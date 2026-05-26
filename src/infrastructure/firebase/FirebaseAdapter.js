import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase.js';

/**
 * Service Pattern - Constructor injection of Firestore db dependency
 * Bridges direct Firestore calls for fetching and saving raw player state.
 */
export class FirebaseAdapter {
  /**
   * @param {object} [firestoreDb] - Firestore instance to use (defaults to global db config)
   */
  constructor(firestoreDb = db) {
    this.db = firestoreDb;
  }

  /**
   * Fetches raw JSON document from Firestore 'players' collection.
   * @param {string} username 
   * @returns {Promise<object|null>}
   */
  async fetchPlayerDoc(username) {
    if (!username) {
      throw new Error("[FirebaseAdapter] Username is required to fetch player document.");
    }
    try {
      const docRef = doc(this.db, 'players', username);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data();
      }
      return null;
    } catch (error) {
      console.error(`[FirebaseAdapter] Failed to fetch player document for '${username}':`, error);
      throw error;
    }
  }

  /**
   * Saves raw JSON document to Firestore 'players' collection.
   * @param {string} username 
   * @param {object} data 
   * @returns {Promise<void>}
   */
  async savePlayerDoc(username, data) {
    if (!username) {
      throw new Error("[FirebaseAdapter] Username is required to save player document.");
    }
    try {
      const docRef = doc(this.db, 'players', username);
      await setDoc(docRef, data);
    } catch (error) {
      console.error(`[FirebaseAdapter] Failed to save player document for '${username}':`, error);
      throw error;
    }
  }

  /**
   * Deletes player document from Firestore 'players' collection.
   * @param {string} username 
   * @returns {Promise<void>}
   */
  async deletePlayerDoc(username) {
    if (!username) {
      throw new Error("[FirebaseAdapter] Username is required to delete player document.");
    }
    try {
      const docRef = doc(this.db, 'players', username);
      await deleteDoc(docRef);
    } catch (error) {
      console.error(`[FirebaseAdapter] Failed to delete player document for '${username}':`, error);
      throw error;
    }
  }

  /**
   * Fetches raw property specifications from Firestore 'property_specs' collection.
   * @returns {Promise<Array<object>>}
   */
  async fetchPropertySpecs() {
    try {
      const colRef = collection(this.db, 'property_specs');
      const querySnapshot = await getDocs(colRef);
      const specs = [];
      querySnapshot.forEach(docSnap => {
        specs.push({ id: docSnap.id, ...docSnap.data() });
      });
      return specs;
    } catch (error) {
      console.error("[FirebaseAdapter] Failed to fetch property specifications:", error);
      throw error;
    }
  }

  /**
   * Saves a raw property specification document to 'property_specs' collection.
   * @param {string} specId 
   * @param {object} specData 
   * @returns {Promise<void>}
   */
  async savePropertySpec(specId, specData) {
    if (!specId) {
      throw new Error("[FirebaseAdapter] specId is required to save property specification.");
    }
    try {
      const docRef = doc(this.db, 'property_specs', specId);
      await setDoc(docRef, specData);
    } catch (error) {
      console.error(`[FirebaseAdapter] Failed to save property specification for '${specId}':`, error);
      throw error;
    }
  }
}
