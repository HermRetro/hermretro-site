"""Rebuild the three cartridges with HermRetro's bundled MCP engine and GBDK."""

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from art import encode

SITE = Path(__file__).resolve().parents[1]
ENGINE = Path(os.getenv("HERMRETRO_ROOT", SITE.parent / "hermretro")) / "engine"
# Output slug, source game, cartridge title and optional starting palette.
CARTRIDGES = {
    "frog-post": ("frog-post", "Frog Post", 1),
    "frog-post-morning": ("frog-post", "Frog Post", 0),
    "frog-post-night": ("frog-post", "Frog Post", 2),
    "dead-letter-lighthouse": (
        "dead-letter-lighthouse",
        "Dead Letter Lighthouse",
        None,
    ),
    "signal-lost": ("signal-lost", "Signal Lost", None),
}


def build():
    if not os.getenv("GB_STUDIO_TOOLCHAIN_ROOT"):
        raise SystemExit(
            "Set GB_STUDIO_TOOLCHAIN_ROOT to a HermRetro toolchain containing .local/gbdk."
        )
    with tempfile.TemporaryDirectory(prefix="hr-rom-") as folder:
        root = Path(folder).resolve()
        env = {**os.environ, "GB_STUDIO_WORKSPACE_ROOT": str(root)}
        with subprocess.Popen(
            ["node", ENGINE / "scripts/start-mcp.mjs"],
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
        ) as engine:
            sequence = 0

            def request(method, params, notify=False):
                nonlocal sequence
                sequence += 1
                packet = {"jsonrpc": "2.0", "method": method, "params": params}
                if not notify:
                    packet["id"] = sequence
                print(json.dumps(packet), file=engine.stdin, flush=True)
                if notify:
                    return
                for line in engine.stdout:
                    result = json.loads(line)
                    if result.get("id") == sequence:
                        if "error" in result:
                            raise RuntimeError(result["error"])
                        return result["result"]
                raise RuntimeError("HermRetro engine exited early")

            def tool(tool_name, **args):
                answer = request("tools/call", {"name": tool_name, "arguments": args})
                if answer.get("isError"):
                    raise RuntimeError(answer["content"])
                return answer.get("structuredContent") or json.loads(
                    answer["content"][0]["text"]
                )

            try:
                request(
                    "initialize",
                    {
                        "protocolVersion": "2025-06-18",
                        "capabilities": {},
                        "clientInfo": {"name": "hermretro-site", "version": "1.0"},
                    },
                )
                request("notifications/initialized", {}, True)
                for slug, (source, title, style) in CARTRIDGES.items():
                    project = root / slug
                    tool(
                        "project_create",
                        name=title,
                        author="HermRetro",
                        destinationPath=str(project),
                        template="c",
                        select=True,
                    )
                    shutil.copyfile(SITE / "games/console.h", project / "src/console.h")
                    (project / "src/art.h").write_text(encode())
                    if style is not None:
                        (project / "src/palette.h").write_text(
                            f"#define FIRST_PALETTE {style}\n"
                        )
                    shutil.copyfile(
                        SITE / "games" / (source + ".c"), project / "src/main.c"
                    )
                    result = tool("rom_build")
                    if not result.get("success"):
                        raise RuntimeError(result)
                    rom = project / "build/game.gbc"
                    print(slug, rom.stat().st_size, result["rom"]["sha256"])
                for slug in CARTRIDGES:
                    shutil.copyfile(
                        root / slug / "build/game.gbc",
                        SITE / "public/roms" / (slug + ".gbc"),
                    )
            finally:
                engine.stdin.close()


if __name__ == "__main__":
    build()
