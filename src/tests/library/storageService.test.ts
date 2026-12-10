import { describe, it, expect, vi, beforeEach } from 'vitest';
import { storageService } from '../../services/storageService';
import { AUTH_TOKEN_KEY, apiClient } from '../../services/apiClient';
import { createJsonResponse, spyOnFetch } from '../testUtils';
import type { SavedLibraryItem } from '../../types';

describe('StorageService & apiClient Library Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('StorageService — Office & Chart Asset Operations', () => {
    it('saveOfficeAsset forwards OFFICE payload with default previewText and tags', async () => {
      const created: SavedLibraryItem = {
        id: 'lib_off_1',
        title: 'Q4 Memo',
        contentType: 'OFFICE',
        content: 'Long memo content body',
        previewText: 'Long memo content body...',
        tags: ['Office', 'DOCUMENT'],
        createdAt: '2026-12-10T00:00:00Z'
      };
      const createSpy = vi.spyOn(apiClient, 'createLibraryItem').mockResolvedValueOnce(created);

      const res = await storageService.saveOfficeAsset({
        title: 'Q4 Memo',
        content: 'Long memo content body'
      });

      expect(res).toEqual(created);
      expect(createSpy).toHaveBeenCalledWith({
        title: 'Q4 Memo',
        contentType: 'OFFICE',
        content: 'Long memo content body',
        previewText: 'Long memo content body...',
        tags: ['Office', 'DOCUMENT']
      });
    });

    it('saveChartAsset validates JSON and throws on malformed chartSpecJson', async () => {
      const createSpy = vi.spyOn(apiClient, 'createLibraryItem');

      await expect(
        storageService.saveChartAsset({
          title: 'Broken Chart',
          chartSpecJson: '{bad json'
        })
      ).rejects.toThrow('Invalid chart specification JSON format.');

      expect(createSpy).not.toHaveBeenCalled();
    });

    it('saveChartAsset persists valid chart JSON and defaults blank title', async () => {
      const createSpy = vi.spyOn(apiClient, 'createLibraryItem').mockResolvedValueOnce({
        id: 'lib_chart_1',
        title: 'Untitled Diagram',
        contentType: 'CHART',
        content: '{"type":"bar"}',
        previewText: 'EgoLytics Bar Chart Specification',
        createdAt: '2026-12-10T00:00:00Z'
      });

      const res = await storageService.saveChartAsset({
        title: '   ',
        chartSpecJson: '{"type":"bar"}',
        chartType: 'Bar'
      });

      expect(res.id).toBe('lib_chart_1');
      expect(createSpy).toHaveBeenCalledWith({
        title: 'Untitled Diagram',
        contentType: 'CHART',
        content: '{"type":"bar"}',
        previewText: 'EgoLytics Bar Chart Specification',
        tags: ['Chart', 'EgoLytics', 'Bar']
      });
    });

    it('getChartAsset returns null when apiClient.getLibraryItem rejects', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(apiClient, 'getLibraryItem').mockRejectedValueOnce(new Error('Not found'));

      const res = await storageService.getChartAsset('missing_id');
      expect(res).toBeNull();
    });

    it('updateChartAsset validates JSON when provided and updates chart item', async () => {
      const updateSpy = vi
        .spyOn(apiClient, 'updateLibraryItem')
        .mockResolvedValue({ success: true, id: 'c_1' });

      await expect(
        storageService.updateChartAsset('c_1', { chartSpecJson: 'not-json' })
      ).rejects.toThrow('Invalid chart specification JSON format.');
      expect(updateSpy).not.toHaveBeenCalled();

      await storageService.updateChartAsset('c_1', {
        title: '  Updated Revenue Chart  ',
        chartSpecJson: '{"nodes":[]}'
      });

      expect(updateSpy).toHaveBeenCalledWith('c_1', {
        title: 'Updated Revenue Chart',
        content: '{"nodes":[]}',
        previewText: undefined,
        tags: undefined
      });
    });

    it('renameChartAsset rejects empty titles and trims valid titles', async () => {
      const updateSpy = vi
        .spyOn(apiClient, 'updateLibraryItem')
        .mockResolvedValueOnce({ success: true, id: 'c_1' });

      await expect(storageService.renameChartAsset('c_1', '   ')).rejects.toThrow(
        'Chart title cannot be empty.'
      );
      expect(updateSpy).not.toHaveBeenCalled();

      await storageService.renameChartAsset('c_1', '  Renamed Flow  ');
      expect(updateSpy).toHaveBeenCalledWith('c_1', { title: 'Renamed Flow' });
    });

    it('duplicateChartAsset throws when original is missing and copies when present', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(apiClient, 'getLibraryItem').mockRejectedValueOnce(new Error('404'));

      await expect(storageService.duplicateChartAsset('missing')).rejects.toThrow(
        'Original chart not found or unauthorized.'
      );

      vi.spyOn(apiClient, 'getLibraryItem').mockResolvedValueOnce({
        id: 'c_1',
        title: 'Architecture Diagram',
        contentType: 'CHART',
        content: '{"type":"flow"}',
        previewText: 'Flow preview',
        tags: ['Chart'],
        createdAt: '2026-12-10T00:00:00Z'
      });
      const createSpy = vi.spyOn(apiClient, 'createLibraryItem').mockResolvedValueOnce({
        id: 'c_2',
        title: 'Architecture Diagram (Copy)',
        contentType: 'CHART',
        content: '{"type":"flow"}',
        previewText: 'Flow preview',
        tags: ['Chart'],
        createdAt: '2026-12-10T00:00:00Z'
      });

      const dup = await storageService.duplicateChartAsset('c_1');
      expect(dup.title).toBe('Architecture Diagram (Copy)');
      expect(createSpy).toHaveBeenCalledWith({
        title: 'Architecture Diagram (Copy)',
        contentType: 'CHART',
        content: '{"type":"flow"}',
        previewText: 'Flow preview',
        tags: ['Chart']
      });
    });
  });

  describe('StorageService — Word Processor Documents & Attachments', () => {
    it('listWordDocuments filters OFFICE items by subtype or valid TipTap payload', async () => {
      const getSpy = vi.spyOn(apiClient, 'getLibraryItems').mockResolvedValueOnce([
        {
          id: 'doc_meta',
          title: 'Metadata Word Doc',
          contentType: 'OFFICE',
          content: 'plain text',
          previewText: 'plain',
          sourceMetadata: { officeSubtype: 'WORD_PROCESSOR' },
          createdAt: '2026-12-10T00:00:00Z'
        },
        {
          id: 'doc_json',
          title: 'JSON Word Doc',
          contentType: 'OFFICE',
          content: JSON.stringify({ version: 1, tiptapDoc: { type: 'doc', content: [] } }),
          previewText: 'json',
          createdAt: '2026-12-10T00:00:00Z'
        },
        {
          id: 'doc_other',
          title: 'Spreadsheet or Corrupted Entry',
          contentType: 'OFFICE',
          content: '{invalid-json',
          previewText: 'bad',
          sourceMetadata: { officeSubtype: 'SPREADSHEET' },
          createdAt: '2026-12-10T00:00:00Z'
        }
      ]);

      const docs = await storageService.listWordDocuments('Word');
      expect(getSpy).toHaveBeenCalledWith('OFFICE', 'Word');
      expect(docs.map((d) => d.id)).toEqual(['doc_meta', 'doc_json']);
    });

    it('saveWordDocument and updateWordDocument map metadata and truncation correctly', async () => {
      const longPreview = 'A'.repeat(200);
      const createSpy = vi.spyOn(apiClient, 'createLibraryItem').mockResolvedValueOnce({
        id: 'wp_1',
        title: 'Untitled Document',
        contentType: 'OFFICE',
        content: '{}',
        previewText: longPreview.slice(0, 160),
        createdAt: '2026-12-10T00:00:00Z'
      });

      await storageService.saveWordDocument({
        title: '   ',
        payloadJson: '{"version":1}',
        previewText: longPreview,
        wordCount: 42,
        charCount: 250,
        pageSize: 'A4',
        orientation: 'portrait'
      });

      expect(createSpy).toHaveBeenCalledWith({
        title: 'Untitled Document',
        contentType: 'OFFICE',
        content: '{"version":1}',
        previewText: longPreview.slice(0, 160),
        sourceMetadata: {
          officeSubtype: 'WORD_PROCESSOR',
          schemaVersion: 1,
          wordCount: 42,
          charCount: 250,
          pageSize: 'A4',
          orientation: 'portrait'
        },
        tags: ['Office', 'WordProcessor']
      });

      const updateSpy = vi
        .spyOn(apiClient, 'updateLibraryItem')
        .mockResolvedValueOnce({ success: true, id: 'wp_1', updatedAt: '2026-12-10T01:00:00Z' });

      const upd = await storageService.updateWordDocument('wp_1', {
        title: '  Final Draft  ',
        expectedUpdatedAt: '2026-12-10T00:00:00Z'
      });

      expect(upd).toEqual({ updatedAt: '2026-12-10T01:00:00Z' });
      expect(updateSpy).toHaveBeenCalledWith('wp_1', {
        title: 'Final Draft',
        content: undefined,
        previewText: undefined,
        expectedUpdatedAt: '2026-12-10T00:00:00Z',
        forceOverwrite: undefined,
        sourceMetadata: undefined,
        tags: ['Office', 'WordProcessor']
      });
    });

    it('getWordDocument returns null on error and duplicateWordDocument copies metadata safely', async () => {
      vi.spyOn(apiClient, 'getLibraryItem').mockRejectedValueOnce(new Error('404'));
      expect(await storageService.getWordDocument('missing')).toBeNull();

      vi.spyOn(apiClient, 'getLibraryItem').mockResolvedValueOnce({
        id: 'wp_orig',
        title: 'Handbook',
        contentType: 'OFFICE',
        content: '{"version":1}',
        previewText: 'Handbook summary',
        sourceMetadata: [],
        createdAt: '2026-12-10T00:00:00Z'
      });
      const createSpy = vi.spyOn(apiClient, 'createLibraryItem').mockResolvedValueOnce({
        id: 'wp_copy',
        title: 'Handbook (Copy)',
        contentType: 'OFFICE',
        content: '{"version":1}',
        previewText: 'Handbook summary',
        createdAt: '2026-12-10T00:00:00Z'
      });

      const copy = await storageService.duplicateWordDocument('wp_orig');
      expect(copy.id).toBe('wp_copy');
      expect(createSpy).toHaveBeenCalledWith({
        title: 'Handbook (Copy)',
        contentType: 'OFFICE',
        content: '{"version":1}',
        previewText: 'Handbook summary',
        sourceMetadata: { officeSubtype: 'WORD_PROCESSOR', schemaVersion: 1 },
        tags: ['Office', 'WordProcessor']
      });
    });

    it('uploadWordImage validates MIME type, 5MB limit, and upload response', async () => {
      const uploadSpy = vi.spyOn(apiClient, 'uploadFiles');

      const badType = new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' });
      await expect(storageService.uploadWordImage(badType)).rejects.toThrow(/unsupported image format/i);

      const oversized = { name: 'big.png', type: 'image/png', size: 6 * 1024 * 1024 } as File;
      await expect(storageService.uploadWordImage(oversized)).rejects.toThrow(/5MB limit/i);
      expect(uploadSpy).not.toHaveBeenCalled();

      const validPng = new File(['png-bytes'], 'photo.png', { type: 'image/png' });
      uploadSpy.mockResolvedValueOnce([
        {
          id: 'att_99',
          conversation_id: 'wp_media_1',
          filename: 'photo.png',
          original_name: 'photo.png',
          mime_type: 'image/png',
          file_size: 9,
          url: '/api/attachments/att_99/file'
        }
      ]);

      const uploaded = await storageService.uploadWordImage(validPng);
      expect(uploaded).toEqual({
        id: 'att_99',
        url: '/api/attachments/att_99/file'
      });

      uploadSpy.mockResolvedValueOnce([]);
      await expect(storageService.uploadWordImage(validPng)).rejects.toThrow(
        /did not return an attachment id/i
      );
    });

    it('delegates listAssets, deleteAsset, getFileUrl, deleteFile, and fetchAttachmentBlob', async () => {
      const listSpy = vi.spyOn(apiClient, 'getLibraryItems').mockResolvedValueOnce([]);
      const delItemSpy = vi.spyOn(apiClient, 'deleteLibraryItem').mockResolvedValueOnce(undefined);
      const delAttSpy = vi.spyOn(apiClient, 'deleteAttachment').mockResolvedValueOnce(undefined);
      const blob = new Blob(['ok']);
      const blobSpy = vi.spyOn(apiClient, 'fetchAttachmentBlob').mockResolvedValueOnce(blob);

      expect(await storageService.listAssets('TEXT', 'plan')).toEqual([]);
      expect(listSpy).toHaveBeenCalledWith('TEXT', 'plan');

      await storageService.deleteAsset('lib_9');
      expect(delItemSpy).toHaveBeenCalledWith('lib_9');

      expect(storageService.getFileUrl('att_1')).toContain('/attachments/att_1/file');

      await storageService.deleteFile('att_1');
      expect(delAttSpy).toHaveBeenCalledWith('att_1');

      expect(await storageService.fetchAttachmentBlob('att_1')).toBe(blob);
      expect(blobSpy).toHaveBeenCalledWith('att_1');
    });
  });

  describe('apiClient — Library HTTP Transport', () => {
    it('encodes category & search query params and maps library items & folders', async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, 'lib-jwt-1');

      const fetchSpy = spyOnFetch(async (url, init) => {
        const headers = init?.headers as Record<string, string>;
        expect(headers.Authorization).toBe('Bearer lib-jwt-1');

        if (url.includes('/library/folders') && init?.method === 'POST') {
          expect(JSON.parse(String(init.body))).toEqual({ name: 'Q1 Plans', color: '#112233' });
          return createJsonResponse({
            success: true,
            folder: { id: 'fld_1', name: 'Q1 Plans', color: '#112233' }
          });
        }
        if (url.includes('/library/folders')) {
          return createJsonResponse({
            success: true,
            folders: [{ id: 'fld_1', name: 'Q1 Plans', color: '#112233' }]
          });
        }
        if (url.endsWith('/library/item%201') && init?.method === 'DELETE') {
          return createJsonResponse({ success: true });
        }
        if (url.endsWith('/library/item_1') && init?.method === 'PATCH') {
          return createJsonResponse({ success: true, id: 'item_1', updatedAt: '2026-12-10T02:00:00Z' });
        }
        return createJsonResponse({
          success: true,
          items: [
            {
              id: 'item_1',
              title: 'Saved Brief',
              contentType: 'RESEARCH',
              content: 'Full brief',
              previewText: 'Full brief',
              folderId: null,
              createdAt: '2026-12-10T00:00:00Z'
            }
          ]
        });
      });

      const filtered = await apiClient.getLibraryItems('RESEARCH', '  roadmap ');
      expect(fetchSpy.mock.calls[0][0]).toMatch(/\/library\?category=RESEARCH&search=roadmap$/);
      expect(filtered[0].tags).toEqual([]);

      await apiClient.getLibraryItems('ALL', '   ');
      expect(fetchSpy.mock.calls[1][0]).toMatch(/\/library$/);

      const folders = await apiClient.getLibraryFolders();
      expect(folders).toHaveLength(1);

      const createdFolder = await apiClient.createLibraryFolder('  Q1 Plans  ', '#112233');
      expect(createdFolder.id).toBe('fld_1');

      const patched = await apiClient.updateLibraryItem('item_1', { title: 'Updated Brief' });
      expect(patched.updatedAt).toBe('2026-12-10T02:00:00Z');

      await apiClient.deleteLibraryItem('item 1');
      expect(fetchSpy.mock.calls[5][0]).toMatch(/\/library\/item%201$/);
    });
  });
});
