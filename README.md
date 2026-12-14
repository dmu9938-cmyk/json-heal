# json-heal

Zero-dependency real-time repair for truncated or malformed JSON emitted by streaming LLMs. Safely parse partial JSON chunks without crashing `JSON.parse()`.

## Installation

```bash
npm install json-heal
```

## Quickstart

```ts
import { parseHealedJson } from "json-heal";

const partialStream = '{"title": "Roadmap", "items": ["Setup CI", "Add tests';
const data = parseHealedJson<{ title: string; items: string[] }>(partialStream);

console.log(data);
// -> { title: "Roadmap", items: ["Setup CI", "Add tests"] }
```

## Roadmap

See the pinned [Roadmap issue](https://github.com/dmu9938-cmyk/json-heal/issues) for upcoming features (single-quoted string normalization, streaming transform helper, and benchmark suite).

## Contributing & Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a Pull Request.
- Report vulnerabilities privately following [SECURITY.md](SECURITY.md).
