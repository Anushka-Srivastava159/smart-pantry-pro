# 📘 Smart Pantry Pro: Code Guide for Beginners

This document explains how the code in `index.html` works. If you've never coded a "React App" before, think of it as three parts working together: the **Brain** (Data), the **Body** (HTML), and the **Style** (Tailwind).

---

## 1. The "State" (The App's Memory)
At the top of our script, we define "States." In React, a State is a piece of data that the app "remembers." Whenever a State changes, the app automatically updates the screen.

```javascript
const [items, setItems] = useState([]); // Remembers your pantry items
const [view, setView] = useState('pantry'); // Remembers which screen you are on
```
*   If we change `view` to `'scan'`, React immediately hides the pantry and shows the camera.
*   If we add a new bag of rice to `items`, the list on the screen grows instantly.

---

## 2. The "Usage Estimation" Logic (The Secret Sauce)
The core of this app is speed. Instead of typing "I used 150g," the app does the math for you.

Each item has two special numbers:
1.  **Usage Portion:** How much you usually use at once (e.g., 100g).
2.  **Current Stock:** How much you have total (e.g., 1000g).

When you click **"USE"**, the app runs this function:
```javascript
const updateQty = (id, delta) => {
    // Take the current amount and subtract the delta (usage portion)
    // Math.max(0, ...) makes sure we never go below zero!
    setItems(items.map(i => i.id === id ? { ...i, current: Math.max(0, i.current + delta) } : i));
};
```

---

## 3. The Scanner (The Eyes)
We use a library called `html5-qrcode`. It works like this:
1.  **Start:** The app asks the browser for permission to use the camera.
2.  **Look:** It searches for a pattern (Barcode or QR).
3.  **Action:** Once it finds a code, it checks your `items` list.
    *   **Matched?** It automatically calls `updateQty` to subtract food.
    *   **New?** It sends you to the "Add Item" screen and fills in the barcode for you.

---

## 4. LocalStorage (The "Save Game" File)
Usually, apps need a database (server) to save data. To keep this app simple and fast, we use `localStorage`.

*   **Saving:** Every time your `items` list changes, this "Effect" runs:
    ```javascript
    useEffect(() => {
        localStorage.setItem('pantry-pro-v1', JSON.stringify(items));
    }, [items]);
    ```
*   **Loading:** When you first open the app, it looks for `'pantry-pro-v1'` in your browser's memory. If it finds it, your pantry appears!

---

## 5. The Design (Tailwind CSS)
Instead of writing a separate CSS file, we use "Utility Classes" in the HTML.
*   `bg-orange-500`: Sets the background to a specific shade of orange.
*   `shadow-lg`: Adds a shadow to make buttons look like they are floating.
*   `max-w-md`: Limits the app's width so it looks like a tall phone screen even on a wide desktop.
*   `glass`: Uses `backdrop-filter: blur` to make the header look like semi-transparent frosted glass.

---

## 6. How the "Grocery List" works
The Grocery List isn't a separate list you have to write. It's a **filtered view** of your pantry.

```javascript
const groceryList = items.filter(i => i.current <= i.min);
```
The app constantly looks at all your items. If the `current` amount is less than or equal to the `min` (threshold) you set, it "teleports" that item onto the Shopping List screen.

---

## Pro Tip: How to expand this
If you want to change the colors, look for `orange` in the code and replace it with `blue` or `emerald`. Because of **Tailwind**, the app will change instantly!