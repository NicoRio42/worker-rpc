type RPCRequest = {
  id: number;
  method: string;
  args: unknown[];
};

type RPCResponse = {
  id: number;
  result?: unknown;
  error?: string;
};

type ServerFunctions = Record<string, (...args: any[]) => any>;

type ClientProxy<T extends ServerFunctions> = {
  [K in keyof T]: T[K] extends (...args: infer Args) => infer Return
    ? (...args: Args) => Promise<Awaited<Return>>
    : never;
} & {
  terminate: () => void;
};

export function createServer<T extends ServerFunctions>(functions: T) {
  return {
    functions,
    start() {
      self.addEventListener(
        "message",
        async (event: MessageEvent<RPCRequest>) => {
          const { id, method, args } = event.data;

          try {
            const fn = functions[method];
            if (!fn) {
              throw new Error(`Method "${method}" not found`);
            }

            const result = await fn(...args);

            const response: RPCResponse = { id, result };
            self.postMessage(response);
          } catch (error) {
            const response: RPCResponse = {
              id,
              error: error instanceof Error ? error.message : String(error),
            };
            self.postMessage(response);
          }
        }
      );
    },
  };
}

export function createClient<T extends { functions: ServerFunctions }>(
  workerPath: string | URL
): ClientProxy<T["functions"]> {
  const worker = new Worker(workerPath, { type: "module" });

  let nextId = 0;

  const pendingRequests = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();

  worker.addEventListener("message", (event: MessageEvent<RPCResponse>) => {
    const { id, result, error } = event.data;
    const pending = pendingRequests.get(id);

    if (!pending) return;

    pendingRequests.delete(id);

    if (error) {
      pending.reject(new Error(error));
    } else {
      pending.resolve(result);
    }
  });

  return new Proxy({} as ClientProxy<T["functions"]>, {
    get(_target, method: string) {
      if (method === "terminate") {
        return () => worker.terminate();
      }

      return (...args: unknown[]) => {
        return new Promise((resolve, reject) => {
          const id = nextId++;
          pendingRequests.set(id, { resolve, reject });

          const request: RPCRequest = { id, method, args };
          worker.postMessage(request);
        });
      };
    },
  });
}
