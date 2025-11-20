const sendBtn = document.getElementById("send_content");
const imageUpload = document.getElementById("image_upload");
//const requestBox = document.getElementById("request_content");
const responseDiv = document.getElementById("response_content");
const rawJsonPre = document.getElementById("raw_json");
const imagePreview = document.getElementById("image_preview");
const sendingIndicator = document.getElementById("sending_indicator");
const copyBtn = document.getElementById("copy_response");

function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function showSending(isSending){
    sendBtn.disabled = isSending;
    sendingIndicator.style.display = isSending ? 'inline-block' : 'none';
}

imageUpload.addEventListener('change', function(){
    const file = imageUpload.files[0];
    if(!file){
        imagePreview.style.display = 'none';
        imagePreview.src = '';
        return;
    }
    const url = URL.createObjectURL(file);
    imagePreview.src = url;
    imagePreview.style.display = 'block';
});

async function postData(base64Image, description){
    const resp = await fetch('/submit-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image, description: description })
    });
    const data = await resp.json().catch(() => null);
    return { ok: resp.ok, status: resp.status, data };
}

function displayResponseContent(received){
    if(received == null){
        responseDiv.textContent = 'No response';
        return;
    }
    // If received is an object, pretty-print JSON; if string, render escaped with preserved linebreaks
    if(typeof received === 'string'){
        const escaped = escapeHtml(received);
        responseDiv.innerHTML = escaped.replace(/\n/g, '<br>');
    } else {
        const pretty = JSON.stringify(received, null, 2);
        responseDiv.textContent = pretty;
    }
}

copyBtn.addEventListener('click', async () => {
    const text = responseDiv.textContent || '';
    try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = 'Copied';
        setTimeout(() => copyBtn.textContent = 'Copy', 1500);
    } catch (e) {
        console.error('Copy failed', e);
    }
});

sendBtn.addEventListener('click', async function(){
    const imageFile = imageUpload.files[0];
    const description = "give me the recepi of this cake";

    if(!imageFile){
        alert('Please upload an image.');
        return;
    }

    showSending(true);

    const reader = new FileReader();
    reader.onload = async function(event){
        const base64Image = event.target.result.split(',')[1] || '';
        try{
            const result = await postData(base64Image, description);
            rawJsonPre.textContent = JSON.stringify({ status: result.status, body: result.data }, null, 2);

            if(result.ok){
                // The server returns { message, received }
                const received = result.data && result.data.received ? result.data.received : result.data;
                displayResponseContent(received);
            } else {
                const msg = (result.data && result.data.error) ? result.data.error : ('Server error: ' + result.status);
                responseDiv.textContent = msg;
            }
        }catch(err){
            console.error('Error submitting data:', err);
            responseDiv.textContent = 'Network or server error. See console for details.';
            rawJsonPre.textContent = JSON.stringify(err, Object.getOwnPropertyNames(err), 2);
        } finally {
            showSending(false);
        }
    };
    reader.readAsDataURL(imageFile);
});