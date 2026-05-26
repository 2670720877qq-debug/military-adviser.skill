#!/usr/bin/env python3
"""
Word 文档（.docx）聊天记录解析器
-------------------------------
支持解析 Word 文档中粘贴的聊天记录，自动识别常见格式：
1. 微信聊天记录复制粘贴到 Word（格式：发送人 时间\n消息内容）
2. 纯文本对话记录（格式：角色名: 消息内容）
3. 表格格式的聊天记录

会尝试自动识别文档结构，提取目标人物的发言。

用法：
    python docx_parser.py --file chat.docx --target "小美" --output output.txt
    python docx_parser.py --file chat.docx --target "小美" --output output.txt --format json
"""
import re
import sys
import json
import argparse
from pathlib import Path

try:
    from docx import Document
except ImportError:
    print("错误：缺少 python-docx 库", file=sys.stderr)
    print("请运行：pip install python-docx", file=sys.stderr)
    sys.exit(1)


def extract_paragraphs(doc_path):
    """提取 Word 文档的所有段落文本和表格内容"""
    doc = Document(doc_path)
    items = []

    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            items.append({"type": "paragraph", "text": text})

    for table in doc.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            combined = " | ".join(c for c in cells if c)
            if combined:
                items.append({"type": "table_row", "text": combined})

    return items


def parse_by_pattern(items, target_name):
    """
    尝试多种模式匹配聊天记录：
    模式1: "发送人 时间\n消息内容"（微信复制粘贴典型格式）
    模式2: "发送人：消息内容" 或 "发送人: 消息内容"
    模式3: "YYYY-MM-DD HH:MM 发送人: 消息"
    """
    full_text = "\n".join(item["text"] for item in items)

    messages = []

    # 模式1: 带时间戳的微信导出格式
    pattern1 = re.compile(
        r"(?P<time>\d{4}[-/]\d{1,2}[-/]\d{1,2}[\s\d:]*)\s+(?P<sender>.+?)[:：]\s*(?P<content>.*?)(?=\n\d{4}[-/]\d{1,2}[-/]\d{1,2}|\n*$)",
        re.DOTALL
    )
    for m in pattern1.finditer(full_text):
        sender = m.group("sender").strip()
        content = m.group("content").strip()
        if target_name in sender and content:
            messages.append({
                "sender": sender,
                "content": content,
                "timestamp": m.group("time").strip(),
            })

    if messages:
        return messages

    # 模式2: 昵称+时间换行+内容的微信复制格式
    pattern2 = re.compile(
        r"^(?P<sender>[^\n]+?)\s*(?:\d{1,2}[:：]\d{2})?\s*\n(?P<content>.*?)(?=\n[^\n]+\s*(?:\d{1,2}[:：]\d{2})?\s*\n|\n*\Z)",
        re.MULTILINE | re.DOTALL
    )
    for m in pattern2.finditer(full_text):
        sender = m.group("sender").strip()
        content = m.group("content").strip()
        if target_name in sender and content and len(sender) < 30:
            messages.append({
                "sender": sender,
                "content": content,
                "timestamp": "",
            })

    if messages:
        return messages

    # 模式3: 冒号分隔的简式对话
    pattern3 = re.compile(r"^(?P<sender>[^:：\n]{1,20})[:：]\s*(?P<content>.+)$", re.MULTILINE)
    for m in pattern3.finditer(full_text):
        sender = m.group("sender").strip()
        content = m.group("content").strip()
        if target_name in sender and content:
            messages.append({
                "sender": sender,
                "content": content,
                "timestamp": "",
            })

    return messages


def extract_all_content(items):
    """不按目标人物过滤，提取所有原始文本"""
    return "\n".join(item["text"] for item in items)


def main():
    parser = argparse.ArgumentParser(description="Word 文档聊天记录解析器")
    parser.add_argument("--file", required=True, help="Word 文档路径（.docx）")
    parser.add_argument("--target", required=True, help="目标人物姓名（只提取此人发出的消息）")
    parser.add_argument("--output", default=None, help="输出文件路径（默认打印到 stdout）")
    parser.add_argument("--format", default="text", choices=["text", "json"],
                        help="输出格式")
    parser.add_argument("--all", action="store_true",
                        help="输出全部原始文本（不按目标过滤，用于 AI 做完整上下文分析）")
    args = parser.parse_args()

    file_path = Path(args.file)
    if not file_path.exists():
        print(f"错误：文件不存在 {file_path}", file=sys.stderr)
        sys.exit(1)

    if not file_path.suffix.lower() == ".docx":
        print("警告：文件不是 .docx 格式，将尝试作为普通文本读取", file=sys.stderr)
        raw = file_path.read_text(encoding="utf-8")
        items = [{"type": "text", "text": raw}]
    else:
        items = extract_paragraphs(file_path)

    if args.all:
        output = extract_all_content(items)
    else:
        messages = parse_by_pattern(items, args.target)

        if args.format == "json":
            output = json.dumps(messages, ensure_ascii=False, indent=2)
        else:
            if not messages:
                output = f"# 原始文档内容（未自动识别到目标人物「{args.target}」的对话，以下为全文）\n\n"
                output += extract_all_content(items)
            else:
                lines = [f"# 从 Word 文档解析的聊天记录", f"目标人物：{args.target}", f"共 {len(messages)} 条消息", ""]
                for msg in messages:
                    ts = f"[{msg['timestamp']}] " if msg.get("timestamp") else ""
                    lines.append(f"**{msg['sender']}** {ts}")
                    lines.append(msg["content"])
                    lines.append("")
                output = "\n".join(lines)

    if args.output:
        Path(args.output).write_text(output, encoding="utf-8")
        count = len(messages) if not args.all else "全部"
        print(f"已输出到 {args.output}，共 {count} 条（目标：{args.target}）")
    else:
        print(output)


if __name__ == "__main__":
    main()
