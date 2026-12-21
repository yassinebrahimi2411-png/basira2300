/* BASIRA — config.js
 * Optional integrations. When a piece is missing, BASIRA says so: it never substitutes sample or simulated results.
 * No secrets here: this file is public. Keep API keys on your own server.
 */
window.BASIRA_CONFIG = {
  /* Object detection (YOLOv13 exported to ONNX, run in the browser with onnxruntime-web).
     Export:  yolo export model=yolov13n.pt format=onnx imgsz=640 opset=12 simplify=True
     Then copy the file to assets/models/yolov13n.onnx  (not shipped: weights are AGPL-3.0, see README). */
  detector: {
    modelUrl: 'assets/models/yolov13n.onnx',
    inputSize: 640,
    minScore: 0.35,
    iou: 0.45,
    ortUrl: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ort.min.js',
    ortWasmPath: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/'
  },
  /* Algerian coins & banknotes (dinar-vision, MIT): ONNX model YOU train with tools/dinar-vision (not shipped, see README).
     Put dinar.onnx (+ model.json from export.py) in assets/models/. Runs on the phone, no upload. */
  /* On-device object detection that needs NO file from you: TensorFlow.js + COCO-SSD (Apache-2.0), downloaded on first use. */
  coco: {
    enabled: true,
    tfUrl: 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
    libUrl: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js',
    minScore: 0.45
  },
  money: {
    libUrl: 'assets/vendor/dinar-vision.min.js',
    modelUrl: 'assets/models/dinar.onnx',
    metaUrl: 'assets/models/model.json',
    minScore: 0.45
  },
  /* BASIRA's own voice (runs in the browser, downloaded once on request). MMS-TTS models: CC-BY-NC 4.0 (non-commercial). */
  ownVoice: {
    enabled: true,
    lib: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1',
    dtype: 'q8',
    models: { ar: 'Xenova/mms-tts-ara', fr: 'Xenova/mms-tts-fra', en: 'Xenova/mms-tts-eng' }
  },
  /* Text recognition: tesseract.js (the Tesseract 5 engine that android-ocr also uses), loaded on demand. */
  ocr: {
    enabled: true,
    url: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    langs: { ar: 'ara+eng', arq: 'ara+eng', fr: 'fra+eng', en: 'eng', tzm: 'fra+eng' }
  },
  /* QR / barcodes: browser BarcodeDetector when available, else jsQR (QR only). */
  codes: {
    jsqrUrl: 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'
  },
  /* Kabyle/Tamazight speech-to-text: URL of YOUR OWN server running the Mmeslay backend (or similar).
     BASIRA POSTs a multipart audio file and reads a JSON text field. Leave '' to use the browser's recogniser. */
  asr: {
    endpoint: '',
    fileField: 'file',
    textField: 'text',
    seconds: 6
  }
};
