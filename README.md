# worker-rpc

A simple package to allow offloading work to a JavaScript Worker with a user-friendly typesafe RPC syntax.

## Installation

Not published on npm for now, and maybe it will never be. Just copy paste the code to your project 🤷‍♂️.

## Usage

In your worker module:

```ts
// worker.ts

import { createServer } from "worker-rpc";

const server = createServer({
  add: (a, b) => a + b,
  multiply: (a, b) => a * b,
});

server.start();
```

In your main module:

```ts
// index.ts

import { createClient } from "worker-rpc";
import type { server } from "./worker.ts";

const worker = createClient<typeof server>(
  new URL("./worker.ts", import.meta.url)
);

const result1 = await worker.add(1, 2);
const result2 = await worker.multiply(result1, 5);

console.log(result2 === 15 ? "success" : "failure");

worker.terminate();
```

## Limitations

You cannot transfer [Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#passing_data_by_transferring_ownership_transferable_objects) with this API.
