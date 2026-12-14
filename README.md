# json-heal

Zero-dependency real-time repair for truncated or malformed JSON emitted by streaming LLMs. Safely parse partial JSON chunks without crashing `JSON.parse()`.

## Installation

```bash
npm install github:dmu9938-cmyk/json-heal
```

## Quickstart

```ts
import { parseHealedJson } from "@dmu9938-cmyk/json-heal";

const partialStream = '{"title": "Roadmap", "items": ["Setup CI", "Add tests';
const data = parseHealedJson<{ title: string; items: string[] }>(partialStream);

console.log(data);
// -> { title: "Roadmap", items: ["Setup CI", "Add tests"] }
```

## Roadmap

- Single-quoted string normalization
- Streaming `TransformStream` helper
- Benchmark suite

## Contributing & Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a Pull Request.
- Report vulnerabilities privately following [SECURITY.md](SECURITY.md).
