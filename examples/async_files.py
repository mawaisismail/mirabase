"""Write, wait on, list, and search files concurrently with AsyncMirabase.

    pip install mirabase      # the published SDK; or ./sdk-python, built from this checkout
    eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)" && python3 examples/async_files.py

With the source stack, load its values with eval "$(scripts/dev/stack.sh env)" instead.
"""
import asyncio
import os

from mirabase import AsyncMirabase

FOLDER = "/notes/async"
NOTES = [
    (f"{FOLDER}/deploy.md", "Deployments run on Tuesdays after the smoke tests pass.\n"),
    (f"{FOLDER}/oncall.md", "Priya covers primary on-call rotation this week.\n"),
    (f"{FOLDER}/backups.md", "Nightly backups run at 02:00 UTC and keep 14 days.\n"),
]


async def main() -> None:
    async with AsyncMirabase(
        base_url=os.environ["MIRABASE_API_URL"],
        api_key=os.environ.get("MIRABASE_API_KEY"),
    ) as mb:
        writes = await asyncio.gather(
            *(
                mb.files.write(path, text, content_type="text/markdown")
                for path, text in NOTES
            )
        )
        print("wrote versions:", [w["version_id"] for w in writes])

        statuses = await mb.processing.wait_all(writes, until="searchable")
        print("searchable:", len(statuses))

        paths = [node["path"] async for node in mb.tree(FOLDER)]
        print("folder contents:", paths)

        hits = await mb.search("when do nightly backups run?", path=FOLDER)
        if hits:
            best = hits[0]
            print("top hit:", best["path"])
        else:
            print("top hit: None")


if __name__ == "__main__":
    asyncio.run(main())
