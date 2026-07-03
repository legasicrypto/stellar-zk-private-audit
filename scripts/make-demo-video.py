#!/usr/bin/env python3
import subprocess
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
FRAMES = ROOT / "artifacts" / "video-frames"
MEDIA = ROOT / "media"
OUTPUT = MEDIA / "private-audit-demo.mp4"

WIDTH = 1280
HEIGHT = 720
SECONDS_PER_SLIDE = 10


SLIDES = [
    (
        "Legasi Private On-Chain Audit Layer",
        [
            "A Stellar + ZK hackathon MVP for credit operations.",
            "Goal: keep loans auditable without publishing wallet, vault, tx, or exact amount data.",
        ],
    ),
    (
        "Problem",
        [
            "A public loan record can make borrowers linkable across wallet, custody, and source-chain activity.",
            "Even redacted events can leak through exact amount deltas or public policy counters.",
        ],
    ),
    (
        "Private Flow",
        [
            "Legasi keeps full operational data off-chain in its private audit trail.",
            "The public chain receives a proof envelope and redacted public inputs only.",
        ],
    ),
    (
        "Public On-Chain Event",
        [
            "schema_version, action_kind, policy_hash, kyc_root",
            "audit_commitment, user_nullifier, position_commitment, risk_band, valid_until",
        ],
    ),
    (
        "ZK Statement",
        [
            "The borrower is included in the current KYC Merkle root.",
            "Requested credit is within the policy LTV limit.",
            "The risk band matches the private LTV.",
            "Commitments bind the hidden wallet, vault, tx, amounts, policy, timestamp, and salt.",
        ],
    ),
    (
        "Soroban Contract",
        [
            "verify_private_loan_open calls an external verifier adapter.",
            "It rejects expired proofs and replayed user nullifiers.",
            "It emits only the redacted PRIVATE_AUDIT event.",
        ],
    ),
    (
        "API Boundary",
        [
            "POST /api/private-audit/loan-open sends caller, proof, publicInputs, and externalRef.",
            "The public payload is tested to exclude user, vault, transaction, and exact amount fields.",
        ],
    ),
    (
        "Audit Bundle",
        [
            "Authorized auditors can recompute audit_commitment from the private bundle.",
            "The public index remains redacted and correlation-resistant.",
        ],
    ),
    (
        "Negative Cases",
        [
            "Bad KYC proof, excessive LTV, altered commitment, expired proof, and replayed nullifier are rejected.",
            "The MVP includes JS and Soroban tests for the redaction and replay paths.",
        ],
    ),
    (
        "Hackathon Isolation",
        [
            "This repository is standalone and public-review friendly.",
            "It contains synthetic fixtures and original demo code only.",
            "No production Legasi application code is imported or copied.",
        ],
    ),
    (
        "Run The Demo",
        [
            "npm run build",
            "npm run audit:check",
            "CARGO_HOME=$PWD/.cargo-home CARGO_TARGET_DIR=$PWD/target npm run contracts:test",
        ],
    ),
    (
        "What To Swap For Production",
        [
            "Replace the mock verifier with a generated Groth16 verifier.",
            "Feed the witness from the private loan, deposit, KYC, and policy records.",
            "Index PRIVATE_AUDIT instead of public loan-created fields for the private path.",
        ],
    ),
]


def font(size, bold=False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/Library/Fonts/Arial Bold.ttf" if bold else "/Library/Fonts/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for candidate in candidates:
        path = Path(candidate)
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


TITLE_FONT = font(54, bold=True)
BODY_FONT = font(34)
SMALL_FONT = font(22)


def draw_wrapped(draw, text, x, y, width, font_obj, fill, line_gap=12):
    avg_char_width = max(1, draw.textlength("ABCDEFGHIJKLMNOPQRSTUVWXYZ", font=font_obj) / 26)
    max_chars = max(10, int(width / avg_char_width))
    lines = []
    for paragraph in text.split("\n"):
        lines.extend(textwrap.wrap(paragraph, width=max_chars) or [""])
    for line in lines:
        draw.text((x, y), line, font=font_obj, fill=fill)
        y += font_obj.size + line_gap
    return y


def render_slide(index, title, bullets):
    image = Image.new("RGB", (WIDTH, HEIGHT), "#f7f3e8")
    draw = ImageDraw.Draw(image)

    draw.rectangle((0, 0, WIDTH, 16), fill="#176e63")
    draw.rectangle((0, HEIGHT - 18, WIDTH, HEIGHT), fill="#2b2f33")
    draw.text((70, 58), title, font=TITLE_FONT, fill="#11181c")

    y = 168
    for bullet in bullets:
        draw.ellipse((76, y + 14, 92, y + 30), fill="#d95f2d")
        y = draw_wrapped(draw, bullet, 116, y, WIDTH - 190, BODY_FONT, "#20272b")
        y += 20

    footer = f"Stellar Hacks: Real-World ZK | slide {index + 1}/{len(SLIDES)}"
    draw.text((70, HEIGHT - 58), footer, font=SMALL_FONT, fill="#4d5559")

    frame = FRAMES / f"slide-{index:02d}.png"
    image.save(frame)
    return frame


def main():
    FRAMES.mkdir(parents=True, exist_ok=True)
    MEDIA.mkdir(parents=True, exist_ok=True)

    frame_list = FRAMES / "frames.txt"
    with frame_list.open("w", encoding="utf-8") as handle:
        for index, (title, bullets) in enumerate(SLIDES):
            frame = render_slide(index, title, bullets)
            handle.write(f"file '{frame}'\n")
            handle.write(f"duration {SECONDS_PER_SLIDE}\n")
        handle.write(f"file '{frame}'\n")

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(frame_list),
            "-f",
            "lavfi",
            "-i",
            "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-shortest",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-r",
            "30",
            "-c:a",
            "aac",
            "-b:a",
            "96k",
            str(OUTPUT),
        ],
        check=True,
    )
    print(OUTPUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
