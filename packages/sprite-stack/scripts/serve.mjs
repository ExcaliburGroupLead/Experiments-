import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

export const packageRoot = fileURLToPath(new URL('../',import.meta.url));
const host = '127.0.0.1';
const types = {'.css':'text/css','.html':'text/html','.js':'text/javascript',
  '.mjs':'text/javascript','.json':'application/json','.png':'image/png'};

export async function startSpriteServer({root = packageRoot, port = 0} = {}) {
  const directory = path.resolve(root);
  const server = http.createServer(async (req,res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const file = path.resolve(directory,'.'+(pathname==='/'?'/demo/index.html':pathname));
      if (!file.startsWith(directory+path.sep)) throw Error('outside root');
      const data = await readFile(file);
      res.setHeader('Content-Type',types[path.extname(file)] || 'application/octet-stream');
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(port,host,() => {
      server.removeListener('error',reject);
      resolve();
    });
  });
  return {
    origin:`http://${host}:${server.address().port}`,
    close:() => new Promise((resolve,reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const {origin} = await startSpriteServer({port:Number(process.env.PORT || 4173)});
  console.log(`Sprite Stack Lab: ${origin}`);
}
