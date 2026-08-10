import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.wav': 'audio/wav',
    '.mp4': 'video/mp4',
    '.woff': 'application/font-woff',
    '.ttf': 'application/font-ttf',
    '.eot': 'application/vnd.ms-fontobject',
    '.otf': 'application/font-otf',
    '.wasm': 'application/wasm'
};

const server = http.createServer((req, res) => {
    try {
        const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let filePath = path.resolve(path.join(__dirname, requestPath));
        const basePath = path.resolve(__dirname);
        
        // Security check: ensure file is within project directory
        if (!filePath.startsWith(basePath)) {
            res.writeHead(403, { 'Content-Type': 'text/html' });
            res.end('<h1>403 - Forbidden</h1>', 'utf-8');
            return;
        }

        if (filePath.endsWith('/') || filePath.endsWith('\\')) {
            filePath = path.join(filePath, 'index.html');
        }

        const extname = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[extname] || 'application/octet-stream';

        fs.readFile(filePath, (err, data) => {
            if (err) {
                if (err.code === 'ENOENT') {
                    res.writeHead(404, { 'Content-Type': 'text/html' });
                    res.end('<h1>404 - File Not Found</h1>', 'utf-8');
                } else if (err.code === 'EISDIR') {
                    // If it's a directory, try to serve index.html
                    const indexPath = path.join(filePath, 'index.html');
                    fs.readFile(indexPath, (indexErr, indexData) => {
                        if (indexErr) {
                            res.writeHead(404, { 'Content-Type': 'text/html' });
                            res.end('<h1>404 - File Not Found</h1>', 'utf-8');
                        } else {
                            res.writeHead(200, { 'Content-Type': 'text/html' });
                            res.end(indexData, 'utf-8');
                        }
                    });
                } else {
                    res.writeHead(500);
                    res.end(`Server Error: ${err.message}`, 'utf-8');
                }
            } else {
                res.writeHead(200, { 'Content-Type': contentType });
                res.end(data, 'utf-8');
            }
        });
    } catch (err) {
        console.error('Server error:', err);
        res.writeHead(500);
        res.end('Internal Server Error', 'utf-8');
    }
});

server.listen(PORT, () => {
    console.log(`\n🚀 Finance System is running!`);
    console.log(`📊 Open your browser and visit: http://localhost:${PORT}`);
    console.log(`\n✨ Financial Reports & Analysis Dashboard`);
    console.log(`💰 View charts, trends, and financial insights\n`);
});

process.on('SIGINT', () => {
    console.log('\n\n✅ Server stopped gracefully');
    process.exit(0);
});
