// This file must be imported FIRST to configure pdfjs before any other module loads it
import * as pdfjs from 'pdfjs-dist';

// Configure pdfjs for Node.js - disable worker completely
pdfjs.GlobalWorkerOptions.workerSrc = '';
pdfjs.GlobalWorkerOptions.workerPort = null;
pdfjs.GlobalWorkerOptions.disableWorker = true;

export { pdfjs };