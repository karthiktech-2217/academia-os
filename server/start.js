import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3001);
const { server } = await createApp();
server.listen(port, () => {
  console.log(`Academia OS API listening on http://localhost:${port}`);
});
