const DB_NAME = "kanji-kotoba-goal-tracker";
const DB_VERSION = 1;
const STORE_ITEMS = "items";
const STORE_NOTES = "notes";
const STORE_SETTINGS = "settings";

function openDB() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        const items = db.createObjectStore(STORE_ITEMS, { keyPath: "id", autoIncrement: true });
        items.createIndex("date", "date", { unique: false });
        items.createIndex("type", "type", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        db.createObjectStore(STORE_NOTES, { keyPath: "id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(storeName, mode, callback) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const result = callback(store);
    transaction.oncomplete = async () => resolve(await result);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function getAllItems() {
  return withStore(STORE_ITEMS, "readonly", (store) => requestPromise(store.getAll()));
}

export async function addItem(item) {
  return withStore(STORE_ITEMS, "readwrite", (store) => requestPromise(store.add(item)));
}

export async function updateItem(item) {
  return withStore(STORE_ITEMS, "readwrite", (store) => requestPromise(store.put(item)));
}

export async function deleteItem(id) {
  return withStore(STORE_ITEMS, "readwrite", (store) => requestPromise(store.delete(id)));
}

export async function getAllNotes() {
  return withStore(STORE_NOTES, "readonly", (store) => requestPromise(store.getAll()));
}

export async function addNote(note) {
  return withStore(STORE_NOTES, "readwrite", (store) => requestPromise(store.add(note)));
}

export async function updateNote(note) {
  return withStore(STORE_NOTES, "readwrite", (store) => requestPromise(store.put(note)));
}

export async function deleteNote(id) {
  return withStore(STORE_NOTES, "readwrite", (store) => requestPromise(store.delete(id)));
}

export async function getSetting(key) {
  return withStore(STORE_SETTINGS, "readonly", (store) => requestPromise(store.get(key)));
}

export async function setSetting(key, value) {
  return withStore(STORE_SETTINGS, "readwrite", (store) => requestPromise(store.put({ key, value })));
}
