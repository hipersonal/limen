import * as maplibregl from "maplibre-gl"
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url"

// Vite emits the worker as a separate asset, including the configured base path.
maplibregl.setWorkerUrl(workerUrl)

export default maplibregl
