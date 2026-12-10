// This file must be loaded FIRST via --import to configure pdfjs before any other module loads it
import * as pdfjs from 'pdfjs-dist';

// Configure pdfjs for Node.js - disable worker completely
pdfjs.GlobalWorkerOptions.workerSrc = '';
pdfjs.GlobalWorkerOptions.workerPort = null;
pdfjs.GlobalWorkerOptions.disableWorker = true;

// Also mock Worker for pdfDoc.ts
global.Worker = class Worker {
  constructor() {
    this.addEventListener = () => {};
    this.removeEventListener = () => {};
    this.postMessage = () => {};
    this.terminate = () => {};
  }
};

export { pdfjs };