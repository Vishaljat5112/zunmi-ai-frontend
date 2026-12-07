import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const frontendRoot = path.resolve(process.cwd());
const esbuild = require(path.join(frontendRoot, 'node_modules/esbuild'));
const { jsPDF } = require(path.join(frontendRoot, 'node_modules/jspdf'));

let tempDir;
let bundled;

function makePdfFile(filename, buildFn) {
  const pdf = new jsPDF();
  buildFn(pdf);
  const arrBuf = pdf.output('arraybuffer');
  return new File([arrBuf], filename, { type: 'application/pdf' });
}

describe('Phase 3 — Word Processor 14 AI Actions, PDF Extraction & Selection Safety', () => {
  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wp-ai-phase3-'));
    const outFile = path.join(tempDir, 'phase3_bundle.cjs');

    await esbuild.build({
      stdin: {
        contents: `
          export * as pdfjsLib from 'pdfjs-dist';
          export { WORD_AI_ACTIONS } from './src/components/studio/aiAssistantTypes.ts';
          export { buildValidatedWordAiRequest, WordProcessorAiPanel } from './src/components/studio/WordProcessorAiPanel.tsx';
          export { extractPdfTextFromFile, prepareAiInsertionContent } from './src/components/studio/documentConverter.ts';
          export { Schema } from '@tiptap/pm/model';
          export { EditorState, TextSelection } from '@tiptap/pm/state';
        `,
        resolveDir: frontendRoot,
        loader: 'ts'
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      outfile: outFile,
      alias: {
        'pdfjs-dist': path.join(frontendRoot, 'node_modules/pdfjs-dist/legacy/build/pdf.mjs')
      },
      define: {
        'import.meta.url': JSON.stringify(
          pathToFileURL(path.join(frontendRoot, 'src/components/studio/documentConverter.ts')).href
        ),
        'import.meta.env': JSON.stringify({ VITE_API_URL: 'http://127.0.0.1:5000/api' })
      }
    });

    bundled = require(outFile);
  });

  after(async () => {
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  test('1. Validates all 14 AI actions and selection vs document context boundaries', () => {
    const { WORD_AI_ACTIONS, buildValidatedWordAiRequest } = bundled;
    assert.equal(WORD_AI_ACTIONS.length, 14);

    for (const act of WORD_AI_ACTIONS) {
      const pdfAttachment =
        act.id === 'analyze_pdf'
          ? [{ id: 'pdf_1', name: 'brief.pdf', mimeType: 'application/pdf', sizeBytes: 1024, extractedText: '[Page 1]\nAnnual revenue grew 24%.' }]
          : [];
      const res = buildValidatedWordAiRequest({
        action: act.id,
        contextScope: act.id === 'summarize_document' ? 'document' : 'selection',
        selectedText: act.id === 'summarize_document' ? '' : 'Highlighted paragraph text.',
        documentText: 'Full document body context for testing.',
        customPrompt: 'Please clarify key milestones.',
        targetLanguage: 'French',
        writingTone: 'Executive',
        attachments: pdfAttachment,
        maxInputChars: 40000
      });

      assert.equal(res.error, undefined, `Expected ${act.id} to succeed, got ${res.error}`);
      assert.ok(res.request);
      assert.equal(res.request.action, act.id);
      if (act.id === 'analyze_pdf') {
        assert.ok(res.request.pdfText?.includes('Annual revenue grew 24%.'));
      }
    }

    // Empty selection on rewrite_text must NOT silently overwrite or run against whole doc
    const emptySelectionRes = buildValidatedWordAiRequest({
      action: 'rewrite_text',
      contextScope: 'selection',
      selectedText: '',
      documentText: 'Entire precious document.',
      customPrompt: '',
      targetLanguage: 'English',
      writingTone: 'Professional',
      attachments: []
    });
    assert.equal(emptySelectionRes.request, undefined);
    assert.match(emptySelectionRes.error, /no text is selected/i);

    // custom_prompt & ask_questions require a prompt
    const missingPromptRes = buildValidatedWordAiRequest({
      action: 'custom_prompt',
      contextScope: 'document',
      selectedText: '',
      documentText: 'Doc body.',
      customPrompt: '   ',
      targetLanguage: 'English',
      writingTone: 'Professional',
      attachments: []
    });
    assert.equal(missingPromptRes.focusPrompt, true);
    assert.match(missingPromptRes.error, /custom prompt/i);

    // Oversized full-document request rejected; oversized background on small selection trimmed safely
    const hugeDoc = 'X'.repeat(50000);
    const oversizedDocRes = buildValidatedWordAiRequest({
      action: 'summarize_document',
      contextScope: 'document',
      selectedText: '',
      documentText: hugeDoc,
      customPrompt: '',
      targetLanguage: 'English',
      writingTone: 'Professional',
      attachments: [],
      maxInputChars: 40000
    });
    assert.equal(oversizedDocRes.request, undefined);
    assert.match(oversizedDocRes.error, /exceed/i);

    const boundedSelRes = buildValidatedWordAiRequest({
      action: 'improve_writing',
      contextScope: 'selection',
      selectedText: 'Fix this sentence.',
      documentText: hugeDoc,
      customPrompt: '',
      targetLanguage: 'English',
      writingTone: 'Professional',
      attachments: [],
      maxInputChars: 40000
    });
    assert.ok(boundedSelRes.request);
    assert.equal(boundedSelRes.request.selectedText, 'Fix this sentence.');
    assert.ok(boundedSelRes.request.selectedText.length + boundedSelRes.request.documentContext.length <= 40000);
  });

  test('2. Extracts real PDF text via pdfjs-dist and rejects image-only/scanned PDFs & invalid files', async () => {
    const { extractPdfTextFromFile, pdfjsLib } = bundled;
    pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(
      path.join(frontendRoot, 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs')
    ).href;

    const readablePdf = makePdfFile('quarterly-report.pdf', (pdf) => {
      pdf.text('Executive Summary: Q4 revenue increased 32 percent.', 10, 20);
      pdf.addPage();
      pdf.text('Page two risk factors and operational outlook.', 10, 20);
    });

    const extracted = await extractPdfTextFromFile(readablePdf, 36000);
    assert.equal(extracted.pageCount, 2);
    assert.equal(extracted.truncated, false);
    assert.ok(extracted.text.includes('[Page 1]'));
    assert.ok(extracted.text.includes('Q4 revenue increased 32 percent.'));
    assert.ok(extracted.text.includes('[Page 2]'));

    // Scanned / image-only PDF (valid PDF page, zero selectable text items)
    const scannedPdf = makePdfFile('scanned.pdf', (_pdf) => {
      // No text items added — models a scanned image-only page
    });

    await assert.rejects(
      () => extractPdfTextFromFile(scannedPdf, 36000),
      /scanned or image-only/i
    );

    // Empty 0-byte PDF file rejected cleanly
    const zeroBytePdf = new File([], 'empty.pdf', { type: 'application/pdf' });
    await assert.rejects(
      () => extractPdfTextFromFile(zeroBytePdf, 36000),
      /invalid pdf signature/i
    );

    // Non-PDF signature rejected
    const fakePdf = new File([new TextEncoder().encode('Not a PDF at all')], 'fake.pdf', {
      type: 'application/pdf'
    });
    await assert.rejects(
      () => extractPdfTextFromFile(fakePdf, 36000),
      /invalid pdf signature/i
    );

    // Oversized (>20MB) PDF file rejected cleanly
    const hugePdfStub = {
      name: 'huge.pdf',
      type: 'application/pdf',
      size: 21 * 1024 * 1024
    };
    await assert.rejects(
      () => extractPdfTextFromFile(hugePdfStub, 36000),
      /20 MB/i
    );

    // PDF exceeding extracted text cap is cleanly truncated to maxChars
    const longTextPdf = makePdfFile('long.pdf', (pdf) => {
      for (let i = 0; i < 15; i++) {
        if (i > 0) pdf.addPage();
        for (let line = 0; line < 5; line++) {
          pdf.text(`Section ${i + 1} line ${line + 1}: Long repeatable audit verification sentence.`, 10, 20 + line * 10);
        }
      }
    });
    const truncatedRes = await extractPdfTextFromFile(longTextPdf, 1000);
    assert.equal(truncatedRes.pageCount, 15);
    assert.equal(truncatedRes.truncated, true);
    assert.equal(truncatedRes.text.length, 1000);
  });

  test('3. Preserves ProseMirror selection ranges for Replace Selected and non-destructive Insert Below', () => {
    const { Schema, EditorState, TextSelection } = bundled;
    const schema = new Schema({
      nodes: {
        doc: { content: 'block+' },
        paragraph: { content: 'inline*', group: 'block' },
        text: { group: 'inline' }
      },
      marks: {}
    });

    const doc = schema.node('doc', null, [
      schema.node('paragraph', null, [schema.text('First paragraph stays unchanged.')]),
      schema.node('paragraph', null, [schema.text('Replace this target phrase inside sentence two.')]),
      schema.node('paragraph', null, [schema.text('Third paragraph stays intact.')])
    ]);

    let state = EditorState.create({ schema, doc });

    // Select "target phrase" in paragraph 2
    const fullTextP2 = 'Replace this target phrase inside sentence two.';
    const p2Start = state.doc.child(0).nodeSize + 1; // offset inside second paragraph
    const from = p2Start + fullTextP2.indexOf('target phrase');
    const to = from + 'target phrase'.length;

    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, from, to)));
    const capturedSnapshot = {
      from: state.selection.from,
      to: state.selection.to,
      text: state.doc.textBetween(state.selection.from, state.selection.to, '\n')
    };
    assert.equal(capturedSnapshot.text, 'target phrase');

    // Simulate focus blur / cursor moving elsewhere while AI generates response
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1, 1)));
    assert.equal(state.selection.from, 1);

    // Replace using captured snapshot preserves paragraph 1, paragraph 3, and surrounding text in paragraph 2
    const replaceState = state.apply(
      state.tr.insertText('refined expression', capturedSnapshot.from, capturedSnapshot.to)
    );
    assert.equal(replaceState.doc.child(0).textContent, 'First paragraph stays unchanged.');
    assert.equal(replaceState.doc.child(1).textContent, 'Replace this refined expression inside sentence two.');
    assert.equal(replaceState.doc.child(2).textContent, 'Third paragraph stays intact.');

    // Insert Below using $pos.after(1) inserts new paragraph below paragraph 2 without overwriting selection
    const anchorPos = Math.max(capturedSnapshot.from, capturedSnapshot.to);
    const $pos = state.doc.resolve(anchorPos);
    const insertPos = $pos.depth >= 1 ? Math.min(state.doc.content.size, $pos.after(1)) : anchorPos;
    const insertedNode = schema.node('paragraph', null, [schema.text('Inserted AI paragraph below.')]);
    const insertBelowState = state.apply(state.tr.insert(insertPos, insertedNode));

    assert.equal(insertBelowState.doc.childCount, 4);
    assert.equal(insertBelowState.doc.child(1).textContent, 'Replace this target phrase inside sentence two.');
    assert.equal(insertBelowState.doc.child(2).textContent, 'Inserted AI paragraph below.');
    assert.equal(insertBelowState.doc.child(3).textContent, 'Third paragraph stays intact.');
  });
});
