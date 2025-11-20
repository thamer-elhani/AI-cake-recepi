// Use CommonJS require for runtime compatibility with the rest of this file.
// If your project is ESM-only, change the file to ESM (e.g. set "type": "module" in package.json)
const { GoogleGenAI } = require("@google/genai");

const http = require('http');
const fs = require('fs');
const path = require('path');

const hostname = 'localhost';
const port = 3000;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
}) ;

async function answer(image, description) {
    try {
        const imagePart = {
            inlineData: {
                data: image,
                mimeType: 'image/jpeg'
            },
        };

        const textPart = {
            text: description,
        };

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [imagePart, textPart],
        });

        // The AI client may return an object — return text if available otherwise the raw response.
        if (response && typeof response.text === 'string') return response.text;
        return response;
    } catch (err) {
        console.error('AI request error:', err);
        throw err;
    }
}

function requestHandler(res, filename, filetype){
    const htmlFilePath = path.join(__dirname, filename);
    const rs = fs.createReadStream(htmlFilePath);
    
    res.statusCode = 200;
    res.setHeader('Content-Type', filetype);
    
    rs.pipe(res);

    rs.on('error', (err) => {
        console.error('File read error:', err);
        if (!res.headersSent) {
            rs.destroy();
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Error loading index.html' }));
        }
    });

    res.on('close', () => {
        rs.destroy();
    });
}

const server = http.createServer((req, res) => {
    // Handle GET requests
    if (req.method === 'GET') {
        if (req.url === '/') {
            requestHandler(res, 'index.html', 'text/html');

            return;
        }
        else if (req.url === '/script.js') {
            requestHandler(res,'script.js', 'text/javascript');
            
            return;
        }
        else if (req.url === '/style.css') {
            requestHandler(res,'style.css', 'text/css');

            return;
        }
        else {
            // 404 for unknown GET requests
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: '404 Not Found' }));
            return;
        }
    }

    // Handle POST requests
    if (req.method === 'POST' && req.url === '/submit-data') {
        let body = '';

        //1.collect data chunks
        req.on('data', chunk => {
            body += chunk.toString();
        });

        //2. when all data is received
        req.on('end', async () => {
            let parseddata;

            try {
                //attempt to parse JSON data
                parseddata = JSON.parse(body);

                console.log("---RECEIVED DATA---");
                console.log('Image received');
                console.log('Description Submitted:', parseddata.description);
                console.log("-------------------");

                // Call the AI and await the result before responding
                try {
                    const aiResult = await answer(parseddata.image, parseddata.description || '');
                    res.statusCode = 200;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({
                        message: 'Data received successfully',
                        received: aiResult
                    }));
                } catch (aiError) {
                    console.error('Error getting AI response:', aiError);
                    res.statusCode = 502;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ error: 'Error generating AI response' }));
                }

            } catch (error) {
                console.error('Error parsing JSON:', error);
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                    message: 'Invalid JSON data'
                }));
            }
        });
        return;
    } else {
        // 404 for unknown POST requests
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: '404 Not Found' }));
        return;
    }
});





server.listen(port, hostname, () => {
  console.log(`Server running at http://${hostname}:${port}/`);
});
