#!/usr/bin/env python3
"""Assert that an Android screencap PNG contains real rendered content.

The emulator smoke test already proves the app process is alive and focused.
That is not the same as the app having painted anything: a WebView that fails
to load its URL, or a renderer that never attaches, leaves a perfectly healthy
process showing a blank screen. This script reads the screenshot the smoke test
captures and fails when the frame is effectively a single flat colour.

Deliberately dependency-free: the GitHub runner has python3 but not
necessarily Pillow, and a missing import must not be mistaken for a blank
screen. PNG decoding is done here with zlib + the five filter types.

Exit codes:
  0  the frame has real content
  1  the frame is blank / unreadable (the caller turns this into a CI failure)
"""

import struct
import sys
import zlib

# A genuinely blank frame is one flat colour: 1 distinct colour, stddev 0.
# These thresholds sit far above that but low enough that a legitimately dark
# 10-foot TV UI (mostly black with a logo and some text) still passes.
MIN_DISTINCT_COLOURS = 4
MIN_LUMA_STDDEV = 4.0
MAX_DOMINANT_FRACTION = 0.99
MIN_DIMENSION = 100


def read_png(path):
    """Return (width, height, channels, raw_pixels) for an 8-bit PNG."""
    with open(path, "rb") as fh:
        data = fh.read()

    if data[:8] != b"\x89PNG\r\n\x1a\n":
        # `adb shell screencap -p` on older images can rewrite \n as \r\n,
        # which corrupts the binary stream. Undo that before giving up.
        data = data.replace(b"\r\n", b"\n")
        if data[:8] != b"\x89PNG\r\n\x1a\n":
            raise ValueError("not a PNG (bad signature)")

    pos = 8
    idat = b""
    width = height = bit_depth = colour_type = None

    while pos + 8 <= len(data):
        (length,) = struct.unpack(">I", data[pos : pos + 4])
        chunk_type = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]

        if chunk_type == b"IHDR":
            (
                width,
                height,
                bit_depth,
                colour_type,
                _compression,
                _filter,
                interlace,
            ) = struct.unpack(">IIBBBBB", chunk)
            if interlace:
                raise ValueError("interlaced PNG is not supported")
        elif chunk_type == b"IDAT":
            idat += chunk
        elif chunk_type == b"IEND":
            break

        pos += 12 + length

    if width is None:
        raise ValueError("no IHDR chunk")
    if bit_depth != 8:
        raise ValueError(f"unsupported bit depth {bit_depth}")

    channels = {0: 1, 2: 3, 4: 2, 6: 4}.get(colour_type)
    if channels is None:
        raise ValueError(f"unsupported colour type {colour_type}")

    raw = zlib.decompress(idat)
    stride = width * channels
    bpp = channels

    out = bytearray()
    prev = bytearray(stride)
    p = 0

    for _y in range(height):
        filter_type = raw[p]
        p += 1
        line = bytearray(raw[p : p + stride])
        p += stride

        if filter_type == 1:  # Sub
            for i in range(bpp, stride):
                line[i] = (line[i] + line[i - bpp]) & 0xFF
        elif filter_type == 2:  # Up
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 0xFF
        elif filter_type == 3:  # Average
            for i in range(stride):
                a = line[i - bpp] if i >= bpp else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 0xFF
        elif filter_type == 4:  # Paeth
            for i in range(stride):
                a = line[i - bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i - bpp] if i >= bpp else 0
                pa = abs(b - c)
                pb = abs(a - c)
                pc = abs(a + b - 2 * c)
                if pa <= pb and pa <= pc:
                    pr = a
                elif pb <= pc:
                    pr = b
                else:
                    pr = c
                line[i] = (line[i] + pr) & 0xFF
        elif filter_type != 0:
            raise ValueError(f"unknown filter type {filter_type}")

        out += line
        prev = line

    return width, height, channels, bytes(out)


def analyse(width, height, channels, pixels):
    """Return a dict of frame statistics."""
    total = width * height
    # Sample at most ~200k pixels; a 1080p frame is 2M and the loop is pure
    # Python. Stride is chosen so the sample is spread over the whole frame.
    step = max(1, total // 200_000)

    colours = set()
    luma_sum = 0.0
    luma_sq_sum = 0.0
    counts = {}
    sampled = 0

    for idx in range(0, total, step):
        off = idx * channels
        if channels >= 3:
            r, g, b = pixels[off], pixels[off + 1], pixels[off + 2]
        else:
            r = g = b = pixels[off]

        key = (r >> 3, g >> 3, b >> 3)
        colours.add(key)
        counts[key] = counts.get(key, 0) + 1

        luma = 0.299 * r + 0.587 * g + 0.114 * b
        luma_sum += luma
        luma_sq_sum += luma * luma
        sampled += 1

    mean = luma_sum / sampled
    variance = max(0.0, (luma_sq_sum / sampled) - (mean * mean))
    dominant = max(counts.values()) / sampled

    return {
        "width": width,
        "height": height,
        "sampled": sampled,
        "distinct_colours": len(colours),
        "luma_mean": mean,
        "luma_stddev": variance ** 0.5,
        "dominant_fraction": dominant,
    }


def main(argv):
    if len(argv) != 2:
        print("usage: check-tv-screenshot.py <screenshot.png>", file=sys.stderr)
        return 1

    path = argv[1]

    try:
        width, height, channels, pixels = read_png(path)
    except (OSError, ValueError, zlib.error) as exc:
        print(f"FAIL: could not read {path}: {exc}")
        return 1

    if width < MIN_DIMENSION or height < MIN_DIMENSION:
        print(f"FAIL: screenshot is {width}x{height}, too small to be a real frame")
        return 1

    stats = analyse(width, height, channels, pixels)

    print(
        "frame {width}x{height}  sampled={sampled}  "
        "colours={distinct_colours}  luma_mean={luma_mean:.1f}  "
        "luma_stddev={luma_stddev:.2f}  dominant={dominant_fraction:.3f}".format(**stats)
    )

    failures = []
    if stats["distinct_colours"] < MIN_DISTINCT_COLOURS:
        failures.append(
            f"only {stats['distinct_colours']} distinct colours "
            f"(need >= {MIN_DISTINCT_COLOURS})"
        )
    if stats["luma_stddev"] < MIN_LUMA_STDDEV:
        failures.append(
            f"luminance stddev {stats['luma_stddev']:.2f} "
            f"(need >= {MIN_LUMA_STDDEV}) - the frame is flat"
        )
    if stats["dominant_fraction"] > MAX_DOMINANT_FRACTION:
        failures.append(
            f"{stats['dominant_fraction'] * 100:.1f}% of the frame is one colour "
            f"(max {MAX_DOMINANT_FRACTION * 100:.0f}%)"
        )

    if failures:
        for reason in failures:
            print(f"FAIL: {reason}")
        print("FAIL: the WebView did not paint - the screen is blank")
        return 1

    print("PASS: the frame contains real rendered content")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
