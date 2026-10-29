import importlib.util
import pathlib
import subprocess
import sys
import tempfile
import unittest


SCRIPT_PATH = (
    pathlib.Path(__file__).parents[1]
    / "skills"
    / "relationship-adviser"
    / "scripts"
    / "chat_analyzer.py"
)
sys.path.insert(0, str(SCRIPT_PATH.parent))
SPEC = importlib.util.spec_from_file_location("chat_analyzer", SCRIPT_PATH)
CHAT_ANALYZER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CHAT_ANALYZER)


class SpeakingStyleTests(unittest.TestCase):
    def test_plain_chinese_is_not_counted_as_emoji(self):
        result = CHAT_ANALYZER.analyze_speaking_style("普通中文，正常标点。")
        self.assertEqual(result["emoji_count"], 0)

    def test_emoji_and_export_placeholder_are_counted(self):
        result = CHAT_ANALYZER.analyze_speaking_style("好呀 😊 [表情]")
        self.assertEqual(result["emoji_count"], 2)

    def test_bracketed_text_is_not_counted_as_emoji(self):
        result = CHAT_ANALYZER.analyze_speaking_style("今天[周一]开会，材料[已确认]")
        self.assertEqual(result["emoji_count"], 0)


class EmotionTests(unittest.TestCase):
    def test_emotion_is_computed_per_message(self):
        result = CHAT_ANALYZER.analyze_emotional_patterns(
            ["今天见到你很开心", "被拒绝了，我很难过"]
        )
        self.assertAlmostEqual(result["positive_ratio"], 0.5)
        self.assertAlmostEqual(result["negative_ratio"], 0.5)

    def test_single_string_is_treated_as_one_message(self):
        result = CHAT_ANALYZER.analyze_emotional_patterns("开心")
        self.assertEqual(result["positive_ratio"], 1.0)


class RawFileTests(unittest.TestCase):
    def test_raw_file_only_loads_the_named_participant(self):
        fixture = pathlib.Path(__file__).parent / "fixtures" / "synthetic-chat.txt"
        texts, count = CHAT_ANALYZER.load_raw_target_text(fixture, "对方")

        self.assertEqual(count, 2)
        self.assertIn("可以呀，我正好也想去。", texts)
        self.assertNotIn("要不要一起去看展？", "\n".join(texts))

    def test_utf8_bom_file_is_parsed(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = pathlib.Path(temp_dir) / "chat.txt"
            path.write_text(
                "2026-08-01 12:00 对方: 周末一起看展吗？\n"
                "2026-08-01 12:03 我: 好啊。\n",
                encoding="utf-8-sig",
            )
            texts, count = CHAT_ANALYZER.load_raw_target_text(path, "对方")

        self.assertEqual(count, 1)
        self.assertEqual(texts[0], "周末一起看展吗？")

    def test_gb18030_file_is_parsed(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            path = pathlib.Path(temp_dir) / "chat.txt"
            path.write_bytes(
                "2026-08-01 12:00 对方: 那周六见。\n".encode("gb18030")
            )
            texts, count = CHAT_ANALYZER.load_raw_target_text(path, "对方")

        self.assertEqual(count, 1)
        self.assertEqual(texts[0], "那周六见。")


class CliTests(unittest.TestCase):
    def test_missing_input_file_exits_with_message(self):
        missing = pathlib.Path(tempfile.gettempdir()) / "wingman-missing-input.txt"
        result = subprocess.run(
            [sys.executable, str(SCRIPT_PATH), "--input", str(missing), "--target", "对方"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )

        self.assertEqual(result.returncode, 1)
        self.assertIn("文件不存在", result.stderr)
        self.assertNotIn("Traceback", result.stderr)


if __name__ == "__main__":
    unittest.main()
