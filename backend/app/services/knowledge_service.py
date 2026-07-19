"""
知识库服务 — 文档分块、向量存储、语义检索。

使用 chromadb 本地向量数据库，无需外部 API。
"""

import logging
import uuid
from pathlib import Path

logger = logging.getLogger(__name__)

# Lazy init
_client = None
_collection = None

KB_DIR = Path("./knowledge_db")


def _get_collection():
    """获取 chromadb collection（懒加载）。"""
    global _client, _collection
    if _collection is None:
        import chromadb
        KB_DIR.mkdir(exist_ok=True)
        _client = chromadb.PersistentClient(path=str(KB_DIR))
        try:
            _collection = _client.get_collection("documents")
        except Exception:
            _collection = _client.create_collection("documents")
    return _collection


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 100) -> list[str]:
    """
    将长文本分割为有重叠的段落块。

    ponytail: 简单按段落+字符数分块，不用复杂 splitter。
    """
    # 先按段落分
    paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
    chunks = []
    current = ""

    for para in paragraphs:
        if len(current) + len(para) < chunk_size:
            current += para + "\n"
        else:
            if current.strip():
                chunks.append(current.strip())
            # overlap: 保留前一块的尾部
            tail = current[-overlap:] if len(current) > overlap else ""
            current = tail + para + "\n"

    if current.strip():
        chunks.append(current.strip())

    # 如果没有自然段落，按字符数强制分块
    if not chunks and len(text) > chunk_size:
        for i in range(0, len(text), chunk_size - overlap):
            chunk = text[i:i + chunk_size]
            if chunk.strip():
                chunks.append(chunk.strip())

    logger.info(f"Chunked {len(text)} chars → {len(chunks)} chunks")
    return chunks


def add_document(title: str, content: str, source: str = "upload") -> int:
    """
    将文档添加到知识库。

    Returns: 添加的 chunk 数量。
    """
    collection = _get_collection()
    chunks = chunk_text(content)
    if not chunks:
        return 0

    ids = [str(uuid.uuid4()) for _ in chunks]
    metadatas = [{"title": title, "source": source, "chunk_index": i} for i in range(len(chunks))]

    try:
        collection.add(documents=chunks, metadatas=metadatas, ids=ids)
        logger.info(f"Added {len(chunks)} chunks for '{title}'")
    except Exception as e:
        logger.warning(f"Chroma add retry: {e}")
        # retry with fresh client
        global _client, _collection
        _client = None
        _collection = None
        collection = _get_collection()
        collection.add(documents=chunks, metadatas=metadatas, ids=ids)

    return len(chunks)


def search(query: str, top_k: int = 5) -> list[dict]:
    """
    语义检索相关文档片段。

    Returns: [{content, title, score}, ...]
    """
    collection = _get_collection()
    if collection.count() == 0:
        return []

    try:
        results = collection.query(query_texts=[query], n_results=min(top_k, collection.count()))
    except Exception:
        return []

    items = []
    if results.get("documents") and results["documents"][0]:
        for i, doc in enumerate(results["documents"][0]):
            meta = results.get("metadatas", [[{}]])[0][i]
            items.append({
                "content": doc,
                "title": meta.get("title", "unknown"),
                "source": meta.get("source", ""),
            })
    return items


def list_documents() -> list[dict]:
    """列出知识库中所有文档标题及 chunk 数。"""
    collection = _get_collection()
    if collection.count() == 0:
        return []

    results = collection.get()
    titles = {}
    for meta in results.get("metadatas", []):
        title = meta.get("title", "unknown")
        titles[title] = titles.get(title, 0) + 1

    return [{"title": k, "chunks": v} for k, v in titles.items()]


def delete_document(title: str) -> bool:
    """删除指定标题的所有文档块。"""
    collection = _get_collection()
    results = collection.get(where={"title": title})
    ids = results.get("ids", [])
    if ids:
        collection.delete(ids=ids)
        logger.info(f"Deleted {len(ids)} chunks for '{title}'")
        return True
    return False


def extract_file_text(filepath: Path) -> str:
    """从文件提取文本内容。"""
    ext = filepath.suffix.lower()
    if ext == ".txt":
        return filepath.read_text(encoding="utf-8")
    elif ext == ".pdf":
        try:
            import pymupdf  # fitz
            doc = pymupdf.open(str(filepath))
            return "\n".join(page.get_text() for page in doc)
        except ImportError:
            raise RuntimeError("需安装 pymupdf: pip install pymupdf")
    elif ext == ".docx":
        from docx import Document
        doc = Document(str(filepath))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    elif ext == ".md":
        return filepath.read_text(encoding="utf-8")
    else:
        raise ValueError(f"不支持的文件类型: {ext}")
