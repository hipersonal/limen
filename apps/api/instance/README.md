# instance/

Where a deployment adds its own backend code. Limen ships this directory
empty on purpose: a deployment that only **adds files here** never conflicts
with an upgrade of Limen. Do not edit tracked Limen files for deployment
behaviour.

| File | Purpose |
| --- | --- |
| `blocks.py` | Call `layouts.blocks.register_block(page_type, block_id, options)` to add a layout block. Imported once at startup. |

See [docs/INSTANCES.md](../../../docs/INSTANCES.md).
