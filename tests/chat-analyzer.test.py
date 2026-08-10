import importlib.util
import pathlib
import sys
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

    def test_raw_file_only_loads_the_named_participant(self):
        fixture = pathlib.Path(__file__).parent / "fixtures" / "synthetic-chat.txt"
        text, count = CHAT_ANALYZER.load_raw_target_text(fixture, "对方")

        self.assertEqual(count, 2)
        self.assertIn("可以呀", text)
        self.assertNotIn("要不要一起去看展", text)


if __name__ == "__main__":
    unittest.main()
