# 🛒 Smart Pantry Pro - Project Master Guide

## 1. Project Overview
A mobile-first web application designed to track kitchen inventory using "Usage Estimation." Instead of weighing items, the user scans a barcode/QR code to subtract a pre-defined portion.

## 2. Quick Start
1.  Open `index.html` in any mobile browser.
2.  Add your first item (e.g., Red Lentils).
3.  Set a "Usage Portion" (e.g., 100g).
4.  Scan to subtract!

## 3. How to use the Scanner
*   **Store Items:** Point the camera at any UPC/EAN barcode on a store-bought box.
*   **Custom Jars:** Use a QR code generator to create codes for your bulk jars. Print them and stick them on.
*   **Link Mode:** The first time you scan an unknown code, the app will ask you to link it to an item.

## 4. Hardware Recommendations
*   **Phone Stand:** A gooseneck phone holder for your kitchen counter.
*   **Label Printer:** A Phomemo or Dymo thermal printer for printing QR codes for your custom jars.

## 5. Technical Details
*   **Storage:** Data is saved in your browser's `localStorage`.
*   **Scanner:** Powered by the `html5-qrcode` library.
*   **UI:** Built with React and Tailwind CSS for a premium mobile experience.
