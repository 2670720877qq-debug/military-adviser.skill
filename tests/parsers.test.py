import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

SCRIPTS_DIR = (
    pathlib.Path(__file__).parents[1]
    / "skills"
    / "relationship-adviser"
    / "scripts"
)
sys.path.insert(0, str(SCRIPTS_DIR))

import wechat_parser  # noqa: E402
import docx_parser  # noqa: E402

try:
    from docx import Document  # noqa: E402
    HAVE_DOCX = True
except ImportError:
    HAVE_DOCX = False


NESTED_HTML = """<!DOCTYPE html>
<html><head><title>聊天记录</title></head>
<body>
  <div class="message">
    <div class="sender">对方</div>
    <div class="time">12:00</div>
    <div class="content">可以呀，<span>我正好也想去</span><img src="emoji.png"></div>
  </div>
  <div class="message">
    <div class="sender">我</div>
    <div class="time">12:01</div>
    <div class="content">那周六下午见？</div>
  </div>
  <div class="message">
    <div class="sender">对方</div>
    <div class="time">12:02</div>
    <div class="content">好，<span>到时候见</span></div>
  </div>
  <script>var fake = "对方: 这是脚本里的假消息";</script>
</body></html>
"""

TXT_FIXTURE = (
    "2026-08-01 12:00 小明: 周末一起吃饭吗？\n"
    "2026-08-01 12:01 小明妈妈: 你们去吧。\n"
    "2026-08-01 12:02 小明: 好，那就周六。\n"
    "2026-08-01 12:03 小明: [图片]\n"
    "2026-08-01 12:04 小明同学: 我也去。\n"
)

CSV_FIXTURE = (
    "sender,content,time\n"
    "小明,一起去看展吗,2026-08-01 12:00\n"
    "小明妈妈,你们去吧,2026-08-01 12:01\n"
)


class HtmlParserTests(unittest.TestCase):
    def test_nested_tags_are_not_truncated_and_script_is_ignored(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = pathlib.Path(temp_dir) / "chat.html"
            path.write_text(NESTED_HTML, encoding="utf-8")
            messages = wechat_parser.parse_wechat_html(path, "对方")

        self.assertEqual(len(messages), 2)
        self.assertEqual(messages[0]["content"], "可以呀，我正好也想去")
        self.assertEqual(messages[1]["content"], "好，到时候见")
        self.assertFalse(any("脚本" in message["content"] for message in messages))


class TextParserTests(unittest.TestCase):
    def _write(self, directory, name, content, encoding="utf-8"):
        path = pathlib.Path(directory) / name
        path.write_text(content, encoding=encoding)
        return path

    def test_target_matches_exact_sender_not_substring(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write(temp_dir, "chat.txt", TXT_FIXTURE)
            messages = wechat_parser.parse_wechat_txt(path, "小明")

        self.assertEqual(len(messages), 2)
        self.assertTrue(all(message["sender"] == "小明" for message in messages))

    def test_target_accepts_aliases(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write(temp_dir, "chat.txt", TXT_FIXTURE)
            messages = wechat_parser.parse_wechat_txt(path, "小明,小明同学")

        self.assertEqual(len(messages), 3)

    def test_system_placeholders_are_filtered(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write(temp_dir, "chat.txt", TXT_FIXTURE)
            messages = wechat_parser.parse_wechat_txt(path, "小明")

        self.assertFalse(any("[图片]" in message["content"] for message in messages))

    def test_utf8_bom_file_parses_first_line(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write(temp_dir, "chat.txt", TXT_FIXTURE, encoding="utf-8-sig")
            messages = wechat_parser.parse_wechat_txt(path, "小明")

        self.assertEqual(len(messages), 2)
        self.assertEqual(messages[0]["timestamp"], "2026-08-01 12:00")

    def test_gb18030_file_parses(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write(temp_dir, "chat.txt", TXT_FIXTURE, encoding="gb18030")
            messages = wechat_parser.parse_wechat_txt(path, "小明")

        self.assertEqual(len(messages), 2)

    def test_csv_uses_exact_sender_match(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._write(temp_dir, "chat.csv", CSV_FIXTURE)
            messages = wechat_parser.parse_wechat_csv(path, "小明")

        self.assertEqual(len(messages), 1)
        self.assertEqual(messages[0]["content"], "一起去看展吗")


@unittest.skipUnless(HAVE_DOCX, "python-docx 未安装")
class DocxParserTests(unittest.TestCase):
    def _build_docx(self, directory):
        document = Document()
        document.add_paragraph("2026-08-01 12:00 对方: 你好呀，最近怎么样？")
        table = document.add_table(rows=1, cols=2)
        table.rows[0].cells[0].text = "我"
        table.rows[0].cells[1].text = "挺好的，你呢？"
        document.add_paragraph("2026-08-01 12:05 对方: 我也很好。")
        path = pathlib.Path(directory) / "chat.docx"
        document.save(path)
        return path

    def _run(self, *args):
        return subprocess.run(
            [sys.executable, str(SCRIPTS_DIR / "docx_parser.py"), *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )

    def test_document_order_is_preserved(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._build_docx(temp_dir)
            items = docx_parser.extract_paragraphs(path)

        types = [item["type"] for item in items]
        self.assertIn("paragraph", types)
        self.assertIn("table_row", types)
        self.assertEqual(types[0], "paragraph")
        self.assertEqual(types[-1], "paragraph")

    def test_all_flag_honours_json_format(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._build_docx(temp_dir)
            result = self._run("--file", str(path), "--all", "--format", "json")

        self.assertEqual(result.returncode, 0, result.stderr)
        payload = json.loads(result.stdout)
        self.assertIn("all_text", payload)
        self.assertIn("你好呀", payload["all_text"])

    def test_target_parsing_returns_messages(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._build_docx(temp_dir)
            result = self._run("--file", str(path), "--target", "对方", "--format", "json")

        self.assertEqual(result.returncode, 0, result.stderr)
        messages = json.loads(result.stdout)
        self.assertEqual(len(messages), 2)
        self.assertTrue(all("对方" in message["sender"] for message in messages))

    def test_all_flag_does_not_require_target(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = self._build_docx(temp_dir)
            result = self._run("--file", str(path), "--all")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("你好呀", result.stdout)


if __name__ == "__main__":
    unittest.main()
