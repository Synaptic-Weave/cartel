import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { FirebaseAdapter } from './FirebaseAdapter';
import * as firestore from 'firebase/firestore';

vi.mock('firebase/firestore', () => {
  return {
    doc: vi.fn(),
    getDoc: vi.fn(),
    setDoc: vi.fn(),
    deleteDoc: vi.fn(),
    collection: vi.fn(),
    getDocs: vi.fn(),
  };
});

vi.mock('../../config/firebase.js', () => {
  return {
    db: {}, // Mock DB
  };
});

describe('FirebaseAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new FirebaseAdapter();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('fetchPlayerDoc', () => {
    it('should throw an error if username is missing', async () => {
      await expect(adapter.fetchPlayerDoc(null)).rejects.toThrow("[FirebaseAdapter] Username is required to fetch player document.");
    });
  });

  describe('savePlayerDoc', () => {
    it('should throw an error if username is missing', async () => {
      await expect(adapter.savePlayerDoc(null, {})).rejects.toThrow("[FirebaseAdapter] Username is required to save player document.");
    });
  });

  describe('deletePlayerDoc', () => {
    it('should throw an error if username is missing', async () => {
      await expect(adapter.deletePlayerDoc(null)).rejects.toThrow("[FirebaseAdapter] Username is required to delete player document.");
    });

    it('should call deleteDoc with correct arguments', async () => {
      const mockDocRef = { id: 'test_doc' };
      firestore.doc.mockReturnValue(mockDocRef);
      firestore.deleteDoc.mockResolvedValue();

      await adapter.deletePlayerDoc('testuser');
      expect(firestore.doc).toHaveBeenCalledWith(adapter.db, 'players', 'testuser');
      expect(firestore.deleteDoc).toHaveBeenCalledWith(mockDocRef);
    });

    it('should log and rethrow error if deleteDoc fails', async () => {
      firestore.doc.mockReturnValue({});
      const error = new Error('Delete failed');
      firestore.deleteDoc.mockRejectedValue(error);

      await expect(adapter.deletePlayerDoc('testuser')).rejects.toThrow('Delete failed');
      expect(console.error).toHaveBeenCalledWith("[FirebaseAdapter] Failed to delete player document for 'testuser':", error);
    });
  });

  describe('fetchPropertySpecs', () => {
    it('should return mapped array of documents', async () => {
      const mockColRef = { id: 'col' };
      firestore.collection.mockReturnValue(mockColRef);
      
      const mockDocs = [
        { id: '1', data: () => ({ name: 'Prop 1' }) },
        { id: '2', data: () => ({ name: 'Prop 2' }) }
      ];
      firestore.getDocs.mockResolvedValue(mockDocs);

      const specs = await adapter.fetchPropertySpecs();
      expect(firestore.collection).toHaveBeenCalledWith(adapter.db, 'property_specs');
      expect(specs).toEqual([
        { id: '1', name: 'Prop 1' },
        { id: '2', name: 'Prop 2' }
      ]);
    });

    it('should log and rethrow error if getDocs fails', async () => {
      firestore.collection.mockReturnValue({});
      const error = new Error('Fetch failed');
      firestore.getDocs.mockRejectedValue(error);

      await expect(adapter.fetchPropertySpecs()).rejects.toThrow('Fetch failed');
      expect(console.error).toHaveBeenCalledWith("[FirebaseAdapter] Failed to fetch property specifications:", error);
    });
  });

  describe('savePropertySpec', () => {
    it('should throw an error if specId is missing', async () => {
      await expect(adapter.savePropertySpec(null, {})).rejects.toThrow("[FirebaseAdapter] specId is required to save property specification.");
    });

    it('should call setDoc with correct arguments', async () => {
      const mockDocRef = { id: 'spec1' };
      firestore.doc.mockReturnValue(mockDocRef);
      firestore.setDoc.mockResolvedValue();

      const data = { price: 100 };
      await adapter.savePropertySpec('spec1', data);
      expect(firestore.doc).toHaveBeenCalledWith(adapter.db, 'property_specs', 'spec1');
      expect(firestore.setDoc).toHaveBeenCalledWith(mockDocRef, data);
    });

    it('should log and rethrow error if setDoc fails', async () => {
      firestore.doc.mockReturnValue({});
      const error = new Error('Save failed');
      firestore.setDoc.mockRejectedValue(error);

      await expect(adapter.savePropertySpec('spec1', {})).rejects.toThrow('Save failed');
      expect(console.error).toHaveBeenCalledWith("[FirebaseAdapter] Failed to save property specification for 'spec1':", error);
    });
  });
});
