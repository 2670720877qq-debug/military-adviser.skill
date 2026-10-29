#!/usr/bin/env python3
"""
聊天记录分析器 — 从目标人物的聊天记录中提取低置信度线索
---------------------------------------------------
输入：由 wechat_parser.py 或 docx_parser.py 输出的文本（或直接用 --file 传入原始 TXT）
输出：结构化的线索报告，可作为人工复核的辅助信息，不用于人格诊断。

分析维度：
1. 大五人格（开放性 / 尽责性 / 外向性 / 宜人性 / 情绪稳定性）
2. 兴趣爱好关键词
3. 情感信号（积极/消极/中性表达模式）
4. 爱的语言倾向
5. 说话风格特征（用词、语气、emoji、句式）

用法：
    # 从已解析的聊天记录分析
    python chat_analyzer.py --input parsed_chat.txt --target "小美"

    # 直接从原始微信导出文件分析
    python chat_analyzer.py --file wechat_export.txt --target "小美"
"""
import re
import sys
import json
import argparse
import importlib.util
from pathlib import Path
from collections import Counter

from _textio import read_text_auto, safe_print, write_text_utf8


BIG_FIVE_KEYWORDS = {
    "开放性": {
        "high": ["新奇", "冒险", "艺术", "创意", "旅行", "尝试", "探索", "博物馆",
                  "展览", "独立电影", "新开的", "异国", "文化", "小众", "哲学",
                  "设计", "手作", "没去过", "特别", "新鲜", "不一样", "有创意",
                  "有意思", "好玩", "有趣", "想学", "好奇"],
        "low": ["常规", "习惯", "熟悉", "传统", "老店", "不喜欢变化", "务实",
                "固定", "保守", "喜欢熟悉的", "稳定", "不想变", "都一样", "懒得去"]
    },
    "尽责性": {
        "high": ["计划", "攻略", "清单", "按时", "整理", "整洁", "自律", "准备",
                  "提前", "详细", "有条理", "时间观念", "靠谱", "规划", "认真",
                  "仔细", "安排好", "准时", "靠谱", "说到做到"],
        "low": ["随性", "临时", "说走就走", "迟到", "乱", "不拘小节", "灵活",
                "随便", "佛系", "拖延", "懒得弄", "无所谓", "就这样吧"]
    },
    "外向性": {
        "high": ["聚会", "朋友", "社交", "聊天", "热闹", "很多人", "出去玩",
                  "认识新", "活跃", "健谈", "群", "派对", "外向", "开朗",
                  "话多", "约", "一起", "见面", "见面聊", "想你陪我"],
        "low": ["独处", "安静", "宅", "一个人", "不想出门", "害羞", "人太多",
                "累了", "不想说话", "在家", "内向", "文静", "慢热",
                "自己待着", "懒得社交", "不想去"]
    },
    "宜人性": {
        "high": ["温柔", "善良", "帮", "体谅", "理解", "妥协", "迁就", "暖心",
                  "共情", "照顾", "体贴", "软", "顾虑别人", "心疼", "听你的",
                  "没关系", "没事的", "我懂你", "别担心"],
        "low": ["有主见", "坚持", "不让步", "独立", "直接", "自我", "强势",
                "较真", "酷", "高冷", "不行", "我不", "不要", "别管我",
                "我觉得不对", "凭什么"]
    },
    "情绪稳定性": {
        "high": ["焦虑", "担心", "紧张", "失眠", "压力", "烦躁", "敏感",
                  "想太多", "情绪化", "小心", "犹豫", "容易受影响", "哭",
                  "难受", "怕", "崩溃", "受不了", "烦死了", "不知道为什么"],
        "low": ["淡定", "冷静", "无所谓", "稳定", "不慌", "从容", "心大",
                "乐观", "松弛", "大条", "没关系", "没事", "算了吧", "随便吧",
                "看开了", "都行"]
    }
}

LOVE_LANGUAGE_KEYWORDS = {
    "肯定的话语": ["夸", "赞美", "好话", "表白", "鼓励", "认可", "肯定",
                   "甜言蜜语", "情话", "说喜欢", "好听", "再说一遍", "爱听"],
    "精心时刻": ["陪", "在一起", "约会", "聊天", "散步", "专注", "陪伴",
                 "一起", "约出来", "见面", "想你陪我", "我想跟你"],
    "收到礼物": ["礼物", "送", "惊喜", "花", "纪念品", "准备", "买",
                 "想要的", "收", "给我买", "谢谢你的", "你送的"],
    "服务行动": ["帮", "修", "做", "分担", "接", "送", "照顾", "代劳",
                 "解决问题", "帮忙", "帮我一下", "你帮我", "麻烦你"],
    "肢体接触": ["抱", "牵", "亲", "靠", "摸头", "拥抱", "牵手",
                 "身体接触", "靠近", "想抱", "抱抱"]
}

EMOJI_PATTERN = re.compile(
    r"(?:[\U0001F1E6-\U0001F1FF]{2}"
    r"|[\U0001F300-\U0001F9FF]"
    r"|[\U0001FA00-\U0001FAFF]"
    r"|[\u2600-\u27BF]"
    r"|[\u00A9\u00AE\u2122\u3030\u303D\u24C2])"
    r"(?:\uFE0F|\uFE0E)?"
    r"|[0-9#*](?:\uFE0F)?\u20E3"
    r"|\[(?:表情|动画表情|图片|语音|视频|文件|位置|名片|链接|红包|转账|撤回了一条消息)\]"
)


def analyze_big_five(text):
    result = {}
    for dim, keywords in BIG_FIVE_KEYWORDS.items():
        high_count = sum(text.count(kw) for kw in keywords["high"])
        low_count = sum(text.count(kw) for kw in keywords["low"])
        total = high_count + low_count
        if total > 0:
            score = 0.5 + (high_count - low_count) / (total * 4)
            score = max(0.1, min(0.9, score))
            confidence = min(1.0, total * 0.08)
            result[dim] = {
                "score": round(score, 2),
                "confidence": round(confidence, 2),
                "high_matches": high_count,
                "low_matches": low_count,
                "tendency": "偏高" if score >= 0.55 else ("偏低" if score <= 0.45 else "中等")
            }
    return result


def analyze_interests(text):
    interest_keywords = {
        "咖啡": ["咖啡", "拿铁", "美式", "手冲", "咖啡店", "星巴克"],
        "摄影": ["摄影", "拍照", "相机", "照片", "拍", "镜头"],
        "运动健身": ["健身", "跑步", "瑜伽", "游泳", "gym", "撸铁", "运动", "跳绳", "帕梅拉"],
        "美食": ["好吃", "吃", "美食", "探店", "外卖", "餐厅", "火锅", "日料", "烧烤", "奶茶", "甜品", "蛋糕"],
        "旅行": ["旅行", "旅游", "出去玩", "想去", "打卡", "机票", "酒店", "风景"],
        "音乐": ["音乐", "歌", "听歌", "演唱会", "live", "乐队", "rap", "民谣", "KTV", "唱歌"],
        "影视": ["电影", "剧", "追剧", "看剧", "综艺", "纪录片", "动漫", "番", "Netflix", "B站"],
        "读书": ["看书", "读书", "小说", "书", "作者", "阅读", "翻书"],
        "艺术": ["画展", "展览", "博物馆", "美术馆", "艺术", "设计", "手账"],
        "游戏": ["游戏", "打游戏", "王者", "吃鸡", "原神", "switch", "steam", "开黑"],
        "宠物": ["猫", "狗", "宠物", "猫咪", "狗狗", "喵", "汪", "主子", "撸猫"],
        "穿搭时尚": ["穿搭", "衣服", "口红", "化妆品", "包包", "鞋子", "美甲", "发型", "香水"],
        "户外": ["爬山", "露营", "徒步", "骑行", "滑雪", "冲浪", "公园"],
        "手工": ["手工", "DIY", "手作", "拼图", "乐高", "画画", "画"],
        "喝酒": ["喝酒", "酒", "酒吧", "清吧", "微醺", "精酿", "红酒", "鸡尾酒"],
    }

    found = {}
    for category, keywords in interest_keywords.items():
        count = sum(text.count(kw) for kw in keywords)
        if count > 0:
            found[category] = count

    sorted_interests = sorted(found.items(), key=lambda x: x[1], reverse=True)
    return sorted_interests


def analyze_emotional_patterns(messages):
    if isinstance(messages, str):
        messages = [{"content": messages}]

    positive_count = 0
    negative_count = 0
    neutral_count = 0

    pos_keywords = ["开心", "高兴", "幸福", "好", "喜欢", "爱", "好看", "可爱",
                    "谢谢", "感动", "笑", "nice", "哈哈", "不错", "完美"]
    neg_keywords = ["难过", "伤心", "生气", "烦", "讨厌", "恨", "不好", "差",
                    "累", "无语", "呵呵", "崩溃", "受不了", "哭", "不开心"]

    for msg in messages:
        content = msg.get("content", "") if isinstance(msg, dict) else msg
        if not isinstance(content, str):
            content = str(content)
        pos = sum(content.count(kw) for kw in pos_keywords)
        neg = sum(content.count(kw) for kw in neg_keywords)

        if pos > neg:
            positive_count += 1
        elif neg > pos:
            negative_count += 1
        else:
            neutral_count += 1

    total = positive_count + negative_count + neutral_count or 1
    return {
        "positive_ratio": round(positive_count / total, 2),
        "negative_ratio": round(negative_count / total, 2),
        "neutral_ratio": round(neutral_count / total, 2),
        "overall_mood": (
            "偏积极" if positive_count / total > 0.4 else
            "偏消极" if negative_count / total > 0.35 else "中性"
        )
    }


def analyze_speaking_style(text):
    emojis = EMOJI_PATTERN.findall(text)
    emoji_count = len(emojis)

    exclamation_count = text.count("!") + text.count("！")
    question_count = text.count("?") + text.count("？")
    ellipsis_count = text.count("...") + text.count("……")
    laughter = text.count("哈") + text.count("笑") + text.count("hh")

    avg_msg_length = 0
    lines = [l for l in text.split("\n") if l.strip()]
    if lines:
        avg_msg_length = sum(len(l) for l in lines) / len(lines)

    top_emojis = []
    if emojis:
        emoji_counter = Counter(emojis)
        top_emojis = emoji_counter.most_common(5)

    return {
        "emoji_count": emoji_count,
        "top_emojis": top_emojis,
        "exclamation_per_1000": round(exclamation_count / max(1, len(text)) * 1000, 1),
        "question_per_1000": round(question_count / max(1, len(text)) * 1000, 1),
        "ellipsis_per_1000": round(ellipsis_count / max(1, len(text)) * 1000, 1),
        "laughter_count": laughter,
        "avg_message_length": round(avg_msg_length, 0),
        "style_hint": (
            "活泼爱用表情" if emoji_count > 20 else
            "偏冷静文字型" if emoji_count < 5 else "适中"
        )
    }


def analyze_love_language(text):
    result = {}
    for lang, keywords in LOVE_LANGUAGE_KEYWORDS.items():
        count = sum(text.count(kw) for kw in keywords)
        if count > 0:
            result[lang] = count

    sorted_ll = sorted(result.items(), key=lambda x: x[1], reverse=True)
    return sorted_ll


def format_report(target_name, big_five, interests, emotional, speaking, love_lang, message_count):
    lines = [
        "# 聊天记录低置信度线索报告",
        f"目标人物：{target_name}",
        f"分析消息数：{message_count} 条",
        "",
        "---",
        "",
        "## 一、大五人格线索（非诊断）",
        "",
    ]

    dim_names = ["开放性", "尽责性", "外向性", "宜人性", "情绪稳定性"]
    for dim in dim_names:
        if dim in big_five:
            d = big_five[dim]
            bar = "█" * int(d["score"] * 20) + "░" * (20 - int(d["score"] * 20))
            lines.append(f"### {dim}：{d['tendency']}（置信度 {int(d['confidence']*100)}%）")
            lines.append(f"`{bar}` {d['score']}")
            lines.append(f"高分信号 {d['high_matches']} 次 | 低分信号 {d['low_matches']} 次")
            lines.append("")
        else:
            lines.append(f"### {dim}：数据不足")
            lines.append("")

    lines += [
        "---",
        "",
        "## 二、兴趣爱好",
        "",
    ]
    if interests:
        lines.append("根据聊天记录中关键词的出现频率：\n")
        for cat, count in interests[:8]:
            lines.append(f"- **{cat}**：出现 {count} 次")
    else:
        lines.append("（未检测到明显兴趣关键词，建议结合其他信息判断）")

    lines += [
        "",
        "---",
        "",
        "## 三、情感基调",
        "",
    ]
    lines.append(f"- 积极情绪占比：{int(emotional['positive_ratio']*100)}%")
    lines.append(f"- 消极情绪占比：{int(emotional['negative_ratio']*100)}%")
    lines.append(f"- 总体情绪倾向：**{emotional['overall_mood']}**")

    lines += [
        "",
        "---",
        "",
        "## 四、爱的语言倾向",
        "",
    ]
    if love_lang:
        for lang, count in love_lang[:3]:
            lines.append(f"- **{lang}**：{count} 个相关信号")
    else:
        lines.append("（未检测到明显的爱的语言信号）")

    lines += [
        "",
        "---",
        "",
        "## 五、说话风格",
        "",
    ]
    lines.append(f"- 平均消息长度：{speaking['avg_message_length']} 字/条")
    lines.append(f"- 表情/emoji 使用：{speaking['emoji_count']} 个")
    if speaking['top_emojis']:
        lines.append(f"- 常用表情：{'、'.join(e[0] for e in speaking['top_emojis'])}")
    lines.append(f"- 风格类型：{speaking['style_hint']}")
    lines.append(f"- 笑声/哈哈次数：{speaking['laughter_count']}")
    lines.append(f"- 感叹号密度：{speaking['exclamation_per_1000']}/千字")
    lines.append(f"- 问号密度：{speaking['question_per_1000']}/千字")

    return "\n".join(lines)


def load_raw_target_text(file_path, target_name):
    """解析原始聊天文件，返回（目标人物消息内容列表, 消息条数）。"""
    suffix = Path(file_path).suffix.lower()

    if suffix == ".docx":
        if importlib.util.find_spec("docx") is None:
            raise ValueError("解析 DOCX 需要安装 python-docx：pip install python-docx")
        from docx_parser import extract_paragraphs, parse_by_pattern
        messages = parse_by_pattern(extract_paragraphs(file_path), target_name)
    else:
        from wechat_parser import parse_wechat_csv, parse_wechat_html, parse_wechat_txt
        if suffix in {".html", ".htm"}:
            messages = parse_wechat_html(str(file_path), target_name)
        elif suffix == ".csv":
            messages = parse_wechat_csv(str(file_path), target_name)
        else:
            messages = parse_wechat_txt(str(file_path), target_name)

    if not messages:
        raise ValueError(f"未找到目标人物“{target_name}”的消息")
    return [message["content"] for message in messages], len(messages)


def main():
    parser = argparse.ArgumentParser(description="聊天记录低置信度线索分析器")
    parser.add_argument("--input", default=None,
                        help="已解析的聊天记录文本（纯文本格式）")
    parser.add_argument("--file", default=None,
                        help="原始聊天记录文件（会尝试解析）")
    parser.add_argument("--target", required=True, help="目标人物姓名")
    parser.add_argument("--output", default=None, help="输出文件路径")
    parser.add_argument("--format", default="text", choices=["text", "json"],
                        help="输出格式")
    args = parser.parse_args()

    if not args.input and not args.file:
        print("错误：必须指定 --input 或 --file", file=sys.stderr)
        sys.exit(1)

    try:
        if args.input:
            input_path = Path(args.input)
            if not input_path.exists():
                print(f"错误：文件不存在 {input_path}", file=sys.stderr)
                sys.exit(1)
            raw_text = read_text_auto(input_path)
            texts = [line.strip() for line in raw_text.split("\n") if line.strip()]
            message_count = len(texts)
        else:
            file_path = Path(args.file)
            if not file_path.exists():
                print(f"错误：文件不存在 {file_path}", file=sys.stderr)
                sys.exit(1)
            texts, message_count = load_raw_target_text(file_path, args.target)
    except (ValueError, OSError) as error:
        print(f"错误：{error}", file=sys.stderr)
        sys.exit(1)

    text = "\n".join(texts)
    big_five = analyze_big_five(text)
    interests = analyze_interests(text)
    emotional = analyze_emotional_patterns(texts)
    speaking = analyze_speaking_style(text)
    love_lang = analyze_love_language(text)

    if args.format == "json":
        output = json.dumps({
            "target": args.target,
            "message_count": message_count,
            "big_five": big_five,
            "interests": [(cat, count) for cat, count in interests],
            "emotional": emotional,
            "love_language": [(lang, count) for lang, count in love_lang],
            "speaking_style": speaking,
        }, ensure_ascii=False, indent=2)
    else:
        output = format_report(args.target, big_five, interests, emotional, speaking, love_lang, message_count)

    if args.output:
        try:
            write_text_utf8(args.output, output)
        except OSError as error:
            print(f"错误：无法写入 {args.output}（{error}）", file=sys.stderr)
            sys.exit(1)
        safe_print(f"分析报告已输出到 {args.output}")
    else:
        safe_print(output)


if __name__ == "__main__":
    main()
