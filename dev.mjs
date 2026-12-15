import { createServer } from "vite";
async function start(port) {
  const server = await createServer({
    server: { host: "127.0.0.1", port, strictPort: true },
  });
  try {
    await server.listen();
    server.printUrls();
  } catch (error) {
    await server.close();
    throw error;
  }
}
try {
  await start(4715);
} catch (error) {
  if (error.code !== "EACCES") throw error;
  await start(14715);
}
