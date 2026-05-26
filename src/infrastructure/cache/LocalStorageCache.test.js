import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LocalStorageCache } from './LocalStorageCache';

describe('LocalStorageCache', () => {
  let cache;

  beforeEach(() => {
    cache = new LocalStorageCache();
    // Do not attempt to clear localStorage if it's partially mocked by JSDOM
  });

  describe('delete', () => {
    it('should return false if username is not provided', () => {
      expect(cache.delete(null)).toBe(false);
      expect(cache.delete('')).toBe(false);
    });

    it('should remove item from localStorage if available', () => {
      const globalWindow = {
        localStorage: {
          removeItem: vi.fn(),
        }
      };
      vi.stubGlobal('window', globalWindow);

      cache.delete('testuser');
      expect(globalWindow.localStorage.removeItem).toHaveBeenCalledWith('focused_hertz_testuser_game_state');
      
      vi.unstubAllGlobals();
    });

    it('should fallback to inMemory map on localStorage error', () => {
      const globalWindow = {
        localStorage: {
          removeItem: () => { throw new Error('Storage Error'); },
        }
      };
      vi.stubGlobal('window', globalWindow);
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      cache._inMemoryFallback.set('focused_hertz_testuser_game_state', { test: true });
      const result = cache.delete('testuser');

      expect(consoleWarnSpy).toHaveBeenCalled();
      expect(result).toBe(true);
      expect(cache._inMemoryFallback.has('focused_hertz_testuser_game_state')).toBe(false);

      consoleWarnSpy.mockRestore();
      vi.unstubAllGlobals();
    });
  });

  describe('get and set (aliases)', () => {
    it('should call load for get', () => {
      const loadSpy = vi.spyOn(cache, 'load').mockReturnValue({ data: 1 });
      const result = cache.get('testuser');
      expect(loadSpy).toHaveBeenCalledWith('testuser');
      expect(result).toEqual({ data: 1 });
    });

    it('should call save for set', () => {
      const saveSpy = vi.spyOn(cache, 'save').mockReturnValue(true);
      const result = cache.set('testuser', { data: 1 });
      expect(saveSpy).toHaveBeenCalledWith('testuser', { data: 1 });
      expect(result).toBe(true);
    });
  });
});
