# /// script
# requires-python = ">=3.12"
# dependencies = [
#   "pillow>=10",
#   "numpy>=1.26",
#   "imagehash>=4.3",
#   "opencv-python-headless>=4.9",
#   "onnxruntime>=1.17",
#   "huggingface_hub>=0.23",
#   "tokenizers>=0.19",
#   "rapidocr-onnxruntime>=1.3",
#   "psutil>=5.9",
# ]
# ///
"""数知探相似度引擎 spike: 验证冷启动(依赖 / 模型体积 / 加载时间)与单条耗时, 全 CPU。

用法: uv run spike_similarity.py <工作目录>
产出: <工作目录>/report.json + 控制台表格。
"""

from __future__ import annotations

import difflib
import json
import os
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any

os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")  # 国内镜像, 避免 HuggingFace 直连不通
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

import cv2
import imagehash
import numpy as np
import psutil
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WORK = Path(sys.argv[1])
MODELS = Path(os.environ.get("SPIKE_MODEL_DIR", "C:/szt_models"))  # 短路径, 避开 Windows 260 字符限制
IMAGES = WORK / "images"
MODELS.mkdir(parents=True, exist_ok=True)
IMAGES.mkdir(parents=True, exist_ok=True)

report: dict[str, Any] = {"timings_ms": {}, "sizes_mb": {}, "scores": {}, "errors": {}}


@contextmanager
def timed(name: str):
    start = time.perf_counter()
    yield
    report["timings_ms"][name] = round((time.perf_counter() - start) * 1000, 1)


def rss_mb() -> float:
    return round(psutil.Process().memory_info().rss / 1024 / 1024, 1)


def dir_size_mb(path: Path) -> float:
    return round(sum(p.stat().st_size for p in path.rglob("*") if p.is_file()) / 1024 / 1024, 1)


# ---------------------------------------------------------------------------
# 1. 合成样本: 品牌 A 原图 + 5 种"仿冒变体" + 2 张无关图
# ---------------------------------------------------------------------------
def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in ("C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/simhei.ttf", "C:/Windows/Fonts/arial.ttf"):
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def make_brand(text: str, fg: str, bg: str, shape: str, size: int = 512) -> Image.Image:
    img = Image.new("RGB", (size, size), bg)
    draw = ImageDraw.Draw(img)
    if shape == "circle":
        draw.ellipse((96, 64, 416, 384), outline=fg, width=18)
        draw.polygon([(256, 120), (352, 330), (160, 330)], fill=fg)
    else:
        draw.rectangle((110, 70, 400, 360), outline=fg, width=18)
        draw.ellipse((176, 136, 336, 296), fill=fg)
    draw.text((size // 2, 440), text, fill=fg, anchor="mm", font=load_font(56))
    return img


samples: dict[str, Image.Image] = {}
with timed("gen_samples"):
    original = make_brand("数知探", "#d62828", "#ffffff", "circle")
    samples["original"] = original
    samples["v_resized"] = original.resize((320, 320), Image.BICUBIC)
    shifted = np.array(original).astype(np.int16)
    shifted[..., 0] = np.clip(shifted[..., 0] - 40, 0, 255)  # 红 -> 偏橙
    shifted[..., 1] = np.clip(shifted[..., 1] + 60, 0, 255)
    samples["v_recolor"] = Image.fromarray(shifted.astype(np.uint8))
    samples["v_crop_noise"] = original.crop((40, 40, 472, 472)).filter(ImageFilter.GaussianBlur(1.2))
    rotated = original.rotate(6, fillcolor="#ffffff")
    ImageDraw.Draw(rotated).text((256, 40), "限时特价 正品保证", fill="#333333", anchor="mm", font=load_font(30))
    samples["v_rotate_text"] = rotated
    samples["v_gray"] = original.convert("L").convert("RGB")
    samples["other_brand"] = make_brand("知源阁", "#1f5fbf", "#f4f4f4", "rect")
    rng = np.random.default_rng(7)
    samples["noise"] = Image.fromarray(rng.integers(0, 255, (512, 512, 3), dtype=np.uint8))
    for name, im in samples.items():
        im.save(IMAGES / f"{name}.png")

names = list(samples)
variants = [n for n in names if n != "original"]

# ---------------------------------------------------------------------------
# 2. pHash / dHash
# ---------------------------------------------------------------------------
imagehash.phash(original)  # 预热(首次调用会 import scipy)
with timed("phash_all_8"):
    hashes = {n: (imagehash.phash(im), imagehash.dhash(im)) for n, im in samples.items()}
with timed("phash_single"):
    imagehash.phash(samples["v_rotate_text"])
report["scores"]["phash_similarity_pct"] = {
    n: round(100 * (1 - (hashes["original"][0] - hashes[n][0]) / 64), 1) for n in variants
}
report["scores"]["dhash_similarity_pct"] = {
    n: round(100 * (1 - (hashes["original"][1] - hashes[n][1]) / 64), 1) for n in variants
}

# ---------------------------------------------------------------------------
# 3. 配色: HSV 直方图 + 巴氏距离
# ---------------------------------------------------------------------------
def hsv_hist(im: Image.Image) -> np.ndarray:
    hsv = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2HSV)
    hist = cv2.calcHist([hsv], [0, 1], None, [30, 32], [0, 180, 0, 256])
    return cv2.normalize(hist, hist).flatten()


with timed("color_hist_all_8"):
    hists = {n: hsv_hist(im) for n, im in samples.items()}
report["scores"]["color_similarity_pct"] = {
    n: round(100 * (1 - cv2.compareHist(hists["original"], hists[n], cv2.HISTCMP_BHATTACHARYYA)), 1) for n in variants
}

# ---------------------------------------------------------------------------
# 4. ORB 局部特征匹配(LOGO 轮廓 / 位置)
# ---------------------------------------------------------------------------
orb = cv2.ORB_create(nfeatures=1000)
matcher = cv2.BFMatcher(cv2.NORM_HAMMING)


def orb_feat(im: Image.Image) -> tuple[Any, Any]:
    gray = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2GRAY)
    return orb.detectAndCompute(gray, None)


def orb_score(a: tuple[Any, Any], b: tuple[Any, Any]) -> float:
    if a[1] is None or b[1] is None:
        return 0.0
    matches = matcher.knnMatch(a[1], b[1], k=2)
    good = [m for m, n in (p for p in matches if len(p) == 2) if m.distance < 0.75 * n.distance]
    return round(100 * len(good) / max(1, min(len(a[0]), len(b[0]))), 1)


with timed("orb_all_8"):
    feats = {n: orb_feat(im) for n, im in samples.items()}
report["scores"]["orb_match_pct"] = {n: orb_score(feats["original"], feats[n]) for n in variants}

# ---------------------------------------------------------------------------
# 5. CLIP 图像向量(ONNX, 量化版; 图像间相似度不依赖语言, 英文 CLIP 即可)
# ---------------------------------------------------------------------------
CLIP_MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
CLIP_STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)


def clip_preprocess(im: Image.Image) -> np.ndarray:
    im = im.convert("RGB")
    w, h = im.size
    scale = 224 / min(w, h)
    im = im.resize((max(224, round(w * scale)), max(224, round(h * scale))), Image.BICUBIC)
    left, top = (im.width - 224) // 2, (im.height - 224) // 2
    im = im.crop((left, top, left + 224, top + 224))
    arr = (np.asarray(im, dtype=np.float32) / 255.0 - CLIP_MEAN) / CLIP_STD
    return arr.transpose(2, 0, 1)[None]


try:
    import onnxruntime as ort
    from huggingface_hub import hf_hub_download

    with timed("clip_download"):
        clip_path = hf_hub_download(
            "Xenova/clip-vit-base-patch32", "onnx/vision_model_quantized.onnx", cache_dir=str(MODELS / "clip")
        )
    report["sizes_mb"]["clip_vision_quantized_onnx"] = round(Path(clip_path).stat().st_size / 1024 / 1024, 1)
    with timed("clip_load"):
        clip_sess = ort.InferenceSession(clip_path, providers=["CPUExecutionProvider"])
    clip_in = clip_sess.get_inputs()[0].name

    def clip_embed(im: Image.Image) -> np.ndarray:
        outs = clip_sess.run(None, {clip_in: clip_preprocess(im)})
        vec = next(o for o in outs if o.ndim == 2)[0]
        return vec / np.linalg.norm(vec)

    clip_embed(original)  # 预热
    with timed("clip_encode_all_8"):
        clip_vecs = {n: clip_embed(im) for n, im in samples.items()}
    with timed("clip_encode_single"):
        clip_embed(samples["v_rotate_text"])
    report["scores"]["clip_cosine_pct"] = {
        n: round(100 * float(clip_vecs["original"] @ clip_vecs[n]), 1) for n in variants
    }
except Exception as exc:  # noqa: BLE001 - spike 里记录错误继续跑
    report["errors"]["clip"] = f"{type(exc).__name__}: {exc}"

# ---------------------------------------------------------------------------
# 6. OCR(RapidOCR, 模型随 pip 包自带)
# ---------------------------------------------------------------------------
try:
    with timed("ocr_import_and_init"):
        from rapidocr_onnxruntime import RapidOCR

        ocr = RapidOCR()
    ocr(np.array(original))  # 预热
    with timed("ocr_single"):
        result, _ = ocr(np.array(samples["v_rotate_text"]))
    report["scores"]["ocr_text_v_rotate_text"] = [line[1] for line in (result or [])]
    with timed("ocr_all_8"):
        for im in samples.values():
            ocr(np.array(im))
except Exception as exc:  # noqa: BLE001
    report["errors"]["ocr"] = f"{type(exc).__name__}: {exc}"

# ---------------------------------------------------------------------------
# 7. 文本: bge-small-zh ONNX 向量 + 序列相似
# ---------------------------------------------------------------------------
titles = {
    "original": "数知探 正品 智能商标监控 官方旗舰店",
    "copycat": "数知探同款 商标监控 智能 旗舰店 正品保证",
    "paraphrase": "官方正品 数知探品牌 智能化商标侵权监测工具",
    "unrelated": "夏季新款 纯棉短袖 T恤 男士 宽松",
}
try:
    from tokenizers import Tokenizer

    with timed("bge_download"):
        bge_path = hf_hub_download("Xenova/bge-small-zh-v1.5", "onnx/model_quantized.onnx", cache_dir=str(MODELS / "bge"))
        tok_path = hf_hub_download("Xenova/bge-small-zh-v1.5", "tokenizer.json", cache_dir=str(MODELS / "bge"))
    report["sizes_mb"]["bge_small_zh_quantized_onnx"] = round(Path(bge_path).stat().st_size / 1024 / 1024, 1)
    with timed("bge_load"):
        bge_sess = ort.InferenceSession(bge_path, providers=["CPUExecutionProvider"])
        tok = Tokenizer.from_file(tok_path)
        tok.enable_truncation(128)
    bge_inputs = {i.name for i in bge_sess.get_inputs()}

    def bge_embed(text: str) -> np.ndarray:
        enc = tok.encode(text)
        feed = {
            "input_ids": np.array([enc.ids], dtype=np.int64),
            "attention_mask": np.array([enc.attention_mask], dtype=np.int64),
        }
        if "token_type_ids" in bge_inputs:
            feed["token_type_ids"] = np.zeros_like(feed["input_ids"])
        out = bge_sess.run(None, feed)[0]
        vec = out[0, 0]  # CLS pooling
        return vec / np.linalg.norm(vec)

    bge_embed("预热")
    with timed("bge_encode_4"):
        tvecs = {k: bge_embed(v) for k, v in titles.items()}
    report["scores"]["text_cosine_pct"] = {
        k: round(100 * float(tvecs["original"] @ tvecs[k]), 1) for k in titles if k != "original"
    }
    report["scores"]["text_seqmatch_pct"] = {
        k: round(100 * difflib.SequenceMatcher(None, titles["original"], titles[k]).ratio(), 1)
        for k in titles
        if k != "original"
    }
except Exception as exc:  # noqa: BLE001
    report["errors"]["text"] = f"{type(exc).__name__}: {exc}"

# ---------------------------------------------------------------------------
# 汇总
# ---------------------------------------------------------------------------
report["sizes_mb"]["models_dir_total"] = dir_size_mb(MODELS)
report["rss_mb_end"] = rss_mb()
report["cpu"] = {"logical_cores": psutil.cpu_count(), "physical_cores": psutil.cpu_count(logical=False)}
(WORK / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

print("=== timings (ms) ===")
for k, v in report["timings_ms"].items():
    print(f"{k:28s} {v:>10.1f}")
print("=== sizes (MB) ===")
for k, v in report["sizes_mb"].items():
    print(f"{k:28s} {v:>10.1f}")
print("=== scores vs original ===")
for metric, table in report["scores"].items():
    print(metric, json.dumps(table, ensure_ascii=False))
print("=== errors ===", json.dumps(report["errors"], ensure_ascii=False))
print("rss_mb_end", report["rss_mb_end"], "cpu", report["cpu"])
