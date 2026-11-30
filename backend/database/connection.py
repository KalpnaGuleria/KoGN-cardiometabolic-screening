import os
import json
import asyncio
from pathlib import Path
from typing import Optional, Dict, Any, List
from motor.motor_asyncio import AsyncIOMotorClient
from backend.config.app_config import MONGODB_URL, DATABASE_NAME, ENVIRONMENT

PERSISTENT_STORE_FILE = Path(os.getenv("KOGN_STORE_FILE", Path(__file__).resolve().parent / "kogn_db_store.json"))
ALLOW_FILE_STORE = os.getenv("KOGN_ALLOW_FILE_STORE", "").lower() in {"1", "true", "yes"}

class DatabaseManager:
    client: Optional[AsyncIOMotorClient] = None
    db = None
    is_mock: bool = False
    _data: Dict[str, List[dict]] = {
        "accounts": [],
        "patients": [],
        "reports": [],
        "assessments": []
    }

    def load_disk_store(self):
        if PERSISTENT_STORE_FILE.exists():
            try:
                with open(PERSISTENT_STORE_FILE, "r") as f:
                    content = json.load(f)
                    if isinstance(content, dict):
                        self._data.update(content)
                        print(f"Loaded persistent data store from {PERSISTENT_STORE_FILE} ({len(self._data.get('patients', []))} patients, {len(self._data.get('assessments', []))} assessments)")
            except Exception as e:
                print(f"Error loading disk store: {e}")

    def save_disk_store(self):
        try:
            with open(PERSISTENT_STORE_FILE, "w") as f:
                json.dump(self._data, f, indent=2)
        except Exception as e:
            print(f"Error writing to persistent disk store: {e}")

db_manager = DatabaseManager()

async def connect_to_db():
    last_error = None
    for attempt in range(3):
        try:
            db_manager.client = AsyncIOMotorClient(MONGODB_URL, serverSelectionTimeoutMS=2000)
            await db_manager.client.admin.command('ping')
            db_manager.db = db_manager.client[DATABASE_NAME]
            db_manager.is_mock = False
            print(f"Connected to MongoDB at {MONGODB_URL} (Database: {DATABASE_NAME})")
            return
        except Exception as error:
            last_error = error
            if db_manager.client:
                db_manager.client.close()
            db_manager.client = None
            db_manager.db = None
            if attempt < 2:
                await asyncio.sleep(0.5)

    if ENVIRONMENT != "production" and ALLOW_FILE_STORE:
        db_manager.load_disk_store()
        db_manager.is_mock = True
        print(f"MongoDB unavailable. Explicit file store enabled: {PERSISTENT_STORE_FILE}")
        return

    db_manager.is_mock = False
    raise RuntimeError(
        "MongoDB is unavailable; refusing to switch clinic records to a different store. "
        "Start MongoDB and restart the API."
    ) from last_error

async def close_db():
    if db_manager.client:
        db_manager.client.close()
        print("Closed MongoDB connection.")

def get_db():
    return db_manager.db

# Helper collection accessors with mock/disk persistence fallback
class PersistentCollection:
    def __init__(self, name: str):
        self.name = name

    async def find_one(self, query: dict) -> Optional[dict]:
        items = db_manager._data.get(self.name, [])
        for item in items:
            match = True
            for k, v in query.items():
                if item.get(k) != v:
                    match = False
                    break
            if match:
                return dict(item)
        return None

    async def insert_one(self, document: dict):
        doc = dict(document)
        if "_id" not in doc:
            doc["_id"] = doc.get("id", str(len(db_manager._data.get(self.name, [])) + 1))
        db_manager._data.setdefault(self.name, []).append(doc)
        db_manager.save_disk_store()
        class InsertResult:
            inserted_id = doc["_id"]
        return InsertResult()

    async def update_one(self, filter_query: dict, update_data: dict):
        items = db_manager._data.get(self.name, [])
        updated = False
        for item in items:
            match = True
            for k, v in filter_query.items():
                if item.get(k) != v:
                    match = False
                    break
            if match:
                if "$set" in update_data:
                    item.update(update_data["$set"])
                    updated = True
                    break
        if updated:
            db_manager.save_disk_store()
        return updated

    def find(self, query: dict):
        items = db_manager._data.get(self.name, [])
        results = []
        for item in items:
            match = True
            for k, v in query.items():
                if item.get(k) != v:
                    match = False
                    break
            if match:
                results.append(dict(item))

        class Cursor:
            def __init__(self, data):
                self.data = data
            def sort(self, key, direction=-1):
                reverse = True if direction == -1 else False
                self.data.sort(key=lambda x: x.get(key, ""), reverse=reverse)
                return self
            async def to_list(self, length=1000):
                return self.data[:length]
        return Cursor(results)

    async def count_documents(self, query: dict) -> int:
        items = db_manager._data.get(self.name, [])
        count = 0
        for item in items:
            match = True
            for k, v in query.items():
                if item.get(k) != v:
                    match = False
                    break
            if match:
                count += 1
        return count

def get_collection(coll_name: str):
    if db_manager.is_mock:
        return PersistentCollection(coll_name)
    if db_manager.db is None:
        raise RuntimeError("Database connection is unavailable.")
    return db_manager.db[coll_name]
