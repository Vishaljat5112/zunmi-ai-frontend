import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Sparkles,
  BarChart3,
  TrendingUp,
  Table,
  CheckCircle2,
  Download,
  Search,
  RefreshCw,
  Bookmark,
  Zap,
  Layers,
  ArrowRight,
  DollarSign,
  PieChart,
  Database
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { aiService } from '../../services/aiService';
import './DataSpreadsheetsPage.css';

interface DataRow {
  [key: string]: string | number | boolean | null | undefined;
}

interface DbDataset {
  id: string;
  name: string;
  filename: string;
  source: string;
  headers: string[];
  rows: DataRow[];
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseNumericValue(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val !== 'string') return null;
  const cleaned = val.replace(/[$,%\s,]/g, '').replace(/\/mo$/i, '').replace(/x$/i, '');
  if (!cleaned || isNaN(Number(cleaned))) return null;
  return Number(cleaned);
}

function isCurrencyHeader(header: string): boolean {
  return /value|revenue|amount|spend|budget|price|cpc|payout|sales/i.test(header);
}

function formatMetricNumber(val: number, isCurrency: boolean): string {
  if (isCurrency) {
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return Number.isInteger(val) ? val.toLocaleString() : val.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

const CHART_COLORS = ['#635BFF', '#10B981', '#8B5CF6', '#3B82F6', '#EC4899', '#F59E0B', '#06B6D4', '#EF4444'];

export const DataSpreadsheetsPage: React.FC = () => {
  const { user, libraryItems, showToast, saveToLibrary } = useApp();

  const savedSpreadsheets = useMemo(
    () => libraryItems.filter((it) => it.contentType === 'SPREADSHEET'),
    [libraryItems]
  );

  const [dbDatasets, setDbDatasets] = useState<DbDataset[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState(false);
  const [activeDataset, setActiveDataset] = useState<DbDataset>({
    id: 'empty',
    name: 'No Dataset Loaded',
    filename: 'dataset.csv',
    source: 'MySQL Database',
    headers: [],
    rows: []
  });
  const [currentHeaders, setCurrentHeaders] = useState<string[]>([]);
  const [currentRows, setCurrentRows] = useState<DataRow[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'summary' | 'raw' | 'cleaning'>('dashboard');

  const [isCleaningData, setIsCleaningData] = useState(false);
  const [hasCleaned, setHasCleaned] = useState(false);
  const [cleaningStats, setCleaningStats] = useState<{
    missingValuesFilled: number;
    whitespaceTrimmed: number;
    duplicatesRemoved: number;
    cleanedAt: string | null;
  }>({
    missingValuesFilled: 0,
    whitespaceTrimmed: 0,
    duplicatesRemoved: 0,
    cleanedAt: null
  });

  const [searchTableQuery, setSearchTableQuery] = useState('');
  const [customAiQuery, setCustomAiQuery] = useState('');
  const [isAnalyzingQuery, setIsAnalyzingQuery] = useState(false);
  const [customAnalysisAnswer, setCustomAnalysisAnswer] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectDataset = useCallback((ds: DbDataset, announce = false) => {
    setActiveDataset(ds);
    setCurrentHeaders(ds.headers);
    setCurrentRows(ds.rows);
    setHasCleaned(false);
    setCleaningStats({
      missingValuesFilled: 0,
      whitespaceTrimmed: 0,
      duplicatesRemoved: 0,
      cleanedAt: null
    });
    setCustomAnalysisAnswer(null);
    if (announce) {
      showToast(`Loaded "${ds.name}" (${ds.rows.length} rows)`, 'info');
    }
  }, [showToast]);

  const parseCsvContentToDataset = useCallback((id: string, name: string, source: string, csvText: string): DbDataset | null => {
    const lines = csvText.split(/\r\n|\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return null;
    const headers = parseCsvLine(lines[0]);
    const rows: DataRow[] = lines.slice(1).map((line) => {
      const cells = parseCsvLine(line);
      const rowObj: DataRow = {};
      headers.forEach((h, idx) => {
        rowObj[h] = cells[idx] ?? '';
      });
      return rowObj;
    });
    return {
      id,
      name,
      filename: `${id}.csv`,
      source,
      headers,
      rows
    };
  }, []);

  const loadDbDatasets = useCallback(async () => {
    if (!user) {
      setDbDatasets([]);
      return;
    }
    setIsLoadingDb(true);
    try {
      const [seoRes, adsRes, dealsRes, contactsRes, ordersRes] = await Promise.allSettled([
        apiClient.getSeoKeywords(),
        apiClient.getAdCampaigns(),
        apiClient.getCrmDeals(),
        apiClient.getCrmContacts({ limit: 50 }),
        apiClient.getStoreOrders()
      ]);

      const loaded: DbDataset[] = [];

      if (seoRes.status === 'fulfilled' && Array.isArray(seoRes.value.keywords) && seoRes.value.keywords.length > 0) {
        loaded.push({
          id: 'db_seo_keywords',
          name: 'SEO Keywords',
          filename: 'db_seo_keywords.csv',
          source: 'MySQL: seo_keywords',
          headers: ['Keyword', 'Search Volume', 'Difficulty', 'Score', 'CPC', 'Intent', 'Status'],
          rows: seoRes.value.keywords.map((k) => ({
            Keyword: String(k.keyword || ''),
            'Search Volume': String(k.searchVolume ?? k.search_volume ?? ''),
            Difficulty: String(k.difficulty || ''),
            Score: Number(k.difficultyScore ?? k.difficulty_score ?? 0),
            CPC: String(k.cpc || ''),
            Intent: String(k.intent || ''),
            Status: String(k.status || '')
          }))
        });
      }

      if (adsRes.status === 'fulfilled' && Array.isArray(adsRes.value.campaigns) && adsRes.value.campaigns.length > 0) {
        loaded.push({
          id: 'db_ad_campaigns',
          name: 'Ad Campaigns',
          filename: 'db_ad_campaigns.csv',
          source: 'MySQL: ad_campaigns',
          headers: ['Campaign', 'Objective', 'Status', 'Budget', 'Impressions', 'Clicks', 'Spend'],
          rows: adsRes.value.campaigns.map((c) => ({
            Campaign: String(c.name || ''),
            Objective: String(c.objective || ''),
            Status: String(c.status || ''),
            Budget: Number(c.budgetAmount ?? c.budget_amount ?? 0),
            Impressions: Number(c.impressions ?? 0),
            Clicks: Number(c.clicks ?? 0),
            Spend: Number(c.spend ?? 0)
          }))
        });
      }

      if (dealsRes.status === 'fulfilled' && Array.isArray(dealsRes.value.deals) && dealsRes.value.deals.length > 0) {
        loaded.push({
          id: 'db_crm_deals',
          name: 'CRM Pipeline Deals',
          filename: 'db_crm_deals.csv',
          source: 'MySQL: crm_deals',
          headers: ['Deal Title', 'Stage', 'Value', 'Probability', 'Contact', 'Company'],
          rows: dealsRes.value.deals.map((d) => ({
            'Deal Title': String(d.title || ''),
            Stage: String(d.stage || ''),
            Value: Number(d.value ?? 0),
            Probability: Number(d.probability ?? 0),
            Contact: String(d.contactName || ''),
            Company: String(d.contactCompany || '')
          }))
        });
      }

      if (contactsRes.status === 'fulfilled' && Array.isArray(contactsRes.value.contacts) && contactsRes.value.contacts.length > 0) {
        loaded.push({
          id: 'db_crm_contacts',
          name: 'CRM Contacts & Leads',
          filename: 'db_crm_contacts.csv',
          source: 'MySQL: crm_contacts',
          headers: ['Name', 'Email', 'Company', 'Type', 'Status', 'Score', 'Est. Value'],
          rows: contactsRes.value.contacts.map((c) => ({
            Name: String(c.name || ''),
            Email: String(c.email || ''),
            Company: String(c.company || ''),
            Type: String(c.type || ''),
            Status: String(c.status || ''),
            Score: Number(c.score ?? 0),
            'Est. Value': Number(c.estimatedValue ?? 0)
          }))
        });
      }

      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value.orders) && ordersRes.value.orders.length > 0) {
        loaded.push({
          id: 'db_store_orders',
          name: 'Store Orders',
          filename: 'db_store_orders.csv',
          source: 'MySQL: store_orders',
          headers: ['Order ID', 'Amount', 'Status', 'Payment', 'Items', 'Created At'],
          rows: ordersRes.value.orders.map((o) => ({
            'Order ID': String(o.id || ''),
            Amount: Number(o.total_amount ?? 0),
            Status: String(o.status || ''),
            Payment: String(o.payment_status || ''),
            Items: Number(o.items_count ?? 1),
            'Created At': o.created_at ? new Date(String(o.created_at)).toLocaleDateString() : ''
          }))
        });
      }

      setDbDatasets(loaded);

      // Auto-select first saved spreadsheet or first populated DB dataset if nothing is loaded yet
      if (activeDataset.id === 'empty') {
        if (savedSpreadsheets.length > 0) {
          const parsed = parseCsvContentToDataset(
            savedSpreadsheets[0].id,
            savedSpreadsheets[0].title.replace(/^Spreadsheet:\s*/i, ''),
            'MySQL: library_items',
            savedSpreadsheets[0].content
          );
          if (parsed) {
            selectDataset(parsed);
            return;
          }
        }
        if (loaded.length > 0) {
          selectDataset(loaded[0]);
        }
      }
    } finally {
      setIsLoadingDb(false);
    }
  }, [user, savedSpreadsheets, activeDataset.id, parseCsvContentToDataset, selectDataset]);

  useEffect(() => {
    loadDbDatasets();
  }, [loadDbDatasets]);

  // Parse Uploaded CSV File
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) return;
        const parsed = parseCsvContentToDataset(
          `upload_${Date.now()}`,
          file.name.replace(/\.csv$/i, ''),
          `Uploaded CSV (${file.name})`,
          text
        );
        if (!parsed) {
          showToast('File contains insufficient data lines.', 'error');
          return;
        }
        parsed.filename = file.name;
        selectDataset(parsed);
        showToast(`Loaded "${file.name}" (${parsed.rows.length} rows, ${parsed.headers.length} columns)`, 'success');
      } catch {
        showToast('Error parsing CSV file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSavedSpreadsheet = (item: { id: string; title: string; content: string }) => {
    const parsed = parseCsvContentToDataset(
      item.id,
      item.title.replace(/^Spreadsheet:\s*/i, ''),
      'MySQL: library_items',
      item.content
    );
    if (!parsed) {
      showToast('Saved spreadsheet has insufficient CSV rows.', 'error');
      return;
    }
    selectDataset(parsed);
    showToast(`Reopened "${item.title}" from MySQL Library`, 'success');
  };

  // 1-Click Deterministic Data Cleaning Operation
  const handleTriggerCleanData = () => {
    if (currentRows.length === 0) {
      showToast('No dataset rows loaded to clean.', 'warning');
      return;
    }
    setIsCleaningData(true);
    let trimmedCount = 0;
    let emptyFilled = 0;
    const seen = new Set<string>();
    const cleaned: DataRow[] = [];

    for (const row of currentRows) {
      const nextRow: DataRow = {};
      for (const h of currentHeaders) {
        const raw = row[h];
        if (raw === undefined || raw === null || String(raw).trim() === '') {
          nextRow[h] = 'N/A';
          emptyFilled++;
        } else {
          const str = String(raw);
          const trimmed = str.trim();
          if (trimmed !== str) trimmedCount++;
          nextRow[h] = trimmed;
        }
      }
      const key = JSON.stringify(nextRow);
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push(nextRow);
      }
    }

    const dupesRemoved = currentRows.length - cleaned.length;
    setCurrentRows(cleaned);
    setCleaningStats({
      missingValuesFilled: emptyFilled,
      whitespaceTrimmed: trimmedCount,
      duplicatesRemoved: dupesRemoved,
      cleanedAt: new Date().toLocaleTimeString()
    });
    setIsCleaningData(false);
    setHasCleaned(true);
    showToast(`Cleaned dataset: ${trimmedCount} trimmed, ${emptyFilled} empty filled, ${dupesRemoved} duplicates removed.`, 'success');
  };

  // Run Real AI Query on Current Spreadsheet
  const handleRunAiQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAiQuery.trim() || currentRows.length === 0) return;

    setIsAnalyzingQuery(true);
    setCustomAnalysisAnswer(null);
    try {
      const sampleCsv = [
        currentHeaders.join(', '),
        ...currentRows.slice(0, 20).map((r) => currentHeaders.map((h) => String(r[h] ?? '')).join(', '))
      ].join('\n');

      const res = await aiService.generateCompletion(
        `Dataset: ${activeDataset.name} (${currentRows.length} rows, source: ${activeDataset.source})\nColumns & Rows:\n${sampleCsv}\n\nQuestion: ${customAiQuery.trim()}`,
        {
          systemPrompt: 'You are Zunme Data Analyst. Analyze ONLY the provided spreadsheet rows and answer concisely in markdown.',
          context: 'SPREADSHEETS'
        }
      );

      if (!res.success || !res.content) {
        throw new Error(res.error || 'AI provider returned empty analysis.');
      }

      setCustomAnalysisAnswer(res.content);
      showToast('AI synthesized data insights', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI provider unavailable for spreadsheet analysis.';
      showToast(msg, 'error');
    } finally {
      setIsAnalyzingQuery(false);
    }
  };

  const handleSaveAnalysisToLibrary = async () => {
    if (!customAnalysisAnswer) return;
    await saveToLibrary({
      title: `Data Analysis: ${activeDataset.name}`,
      contentType: 'RESEARCH',
      previewText: customAnalysisAnswer.slice(0, 140) + '...',
      content: customAnalysisAnswer,
      tags: ['Spreadsheets', 'AI Analysis']
    });
  };

  const handleSaveDatasetToLibrary = async () => {
    if (currentRows.length === 0 || currentHeaders.length === 0) {
      showToast('No dataset loaded to save.', 'warning');
      return;
    }
    const csv = [
      currentHeaders.join(','),
      ...currentRows.map((r) => currentHeaders.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    await saveToLibrary({
      title: `Spreadsheet: ${activeDataset.name}`,
      contentType: 'SPREADSHEET',
      previewText: `${currentRows.length} rows × ${currentHeaders.length} columns`,
      content: csv,
      tags: ['Spreadsheets', 'CSV']
    });
  };

  // Dynamically computed analytics from active rows & headers
  const analytics = useMemo(() => {
    const totalCells = currentRows.length * currentHeaders.length;
    let nonEmptyCells = 0;
    for (const r of currentRows) {
      for (const h of currentHeaders) {
        const v = r[h];
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          nonEmptyCells++;
        }
      }
    }
    const completenessPct = totalCells > 0 ? Math.round((nonEmptyCells / totalCells) * 1000) / 10 : 0;

    // Detect numeric columns (at least 50% of non-empty values parse as numbers)
    const numericHeaders = currentHeaders.filter((h) => {
      if (currentRows.length === 0) return false;
      let valid = 0;
      let nonEmpty = 0;
      for (const r of currentRows) {
        const v = r[h];
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          nonEmpty++;
          if (parseNumericValue(v) !== null) valid++;
        }
      }
      return nonEmpty > 0 && valid / nonEmpty >= 0.5;
    });

    // Prefer currency-like header for primary numeric metric
    const primaryNumericHeader =
      numericHeaders.find((h) => isCurrencyHeader(h)) || numericHeaders[0] || null;

    let numericSum = 0;
    let numericCount = 0;
    if (primaryNumericHeader) {
      for (const r of currentRows) {
        const num = parseNumericValue(r[primaryNumericHeader]);
        if (num !== null) {
          numericSum += num;
          numericCount++;
        }
      }
    }
    const numericAvg = numericCount > 0 ? numericSum / numericCount : 0;
    const primaryIsCurrency = primaryNumericHeader ? isCurrencyHeader(primaryNumericHeader) : false;

    // Detect label column & categorical column
    const labelHeader = currentHeaders.find((h) => !numericHeaders.includes(h)) || currentHeaders[0] || null;
    const categoryHeader =
      currentHeaders.find((h) => !numericHeaders.includes(h) && /status|stage|intent|difficulty|type|category|platform/i.test(h)) ||
      currentHeaders.find((h) => !numericHeaders.includes(h) && h !== labelHeader) ||
      labelHeader;

    // Dynamic bar chart data (top 8 records by primary numeric value)
    const barItems = primaryNumericHeader && labelHeader
      ? [...currentRows]
          .map((r, i) => ({
            label: String(r[labelHeader] || `Row ${i + 1}`).slice(0, 16),
            value: parseNumericValue(r[primaryNumericHeader]) ?? 0
          }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8)
      : [];
    const maxBarVal = Math.max(...barItems.map((b) => b.value), 1);

    // Dynamic distribution breakdown by categoryHeader
    const groupMap = new Map<string, { count: number; numericSum: number }>();
    if (categoryHeader) {
      for (const r of currentRows) {
        const key = String(r[categoryHeader] || 'Unspecified').trim() || 'Unspecified';
        const prev = groupMap.get(key) || { count: 0, numericSum: 0 };
        const num = primaryNumericHeader ? (parseNumericValue(r[primaryNumericHeader]) ?? 0) : 0;
        groupMap.set(key, { count: prev.count + 1, numericSum: prev.numericSum + num });
      }
    }
    const breakdownItems = Array.from(groupMap.entries())
      .map(([name, info], idx) => ({
        name,
        count: info.count,
        percent: currentRows.length > 0 ? Math.round((info.count / currentRows.length) * 1000) / 10 : 0,
        numericSum: info.numericSum,
        numericAvg: info.count > 0 ? info.numericSum / info.count : 0,
        color: CHART_COLORS[idx % CHART_COLORS.length]
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalCells,
      nonEmptyCells,
      emptyCells: totalCells - nonEmptyCells,
      completenessPct,
      primaryNumericHeader,
      primaryIsCurrency,
      numericSum,
      numericAvg,
      labelHeader,
      categoryHeader,
      barItems,
      maxBarVal,
      breakdownItems
    };
  }, [currentRows, currentHeaders]);

  // Filtered rows for Raw Data tab
  const filteredRows = useMemo(() => {
    if (!searchTableQuery.trim()) return currentRows;
    const query = searchTableQuery.toLowerCase();
    return currentRows.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(query))
    );
  }, [currentRows, searchTableQuery]);

  return (
    <div className="spreadsheets-workspace">
      {/* Header Area */}
      <div className="spreadsheets-header">
        <div className="spreadsheets-title-group">
          <h1>
            <FileSpreadsheet size={28} color="#635BFF" />
            <span>AI Data &amp; Spreadsheets Workspace</span>
          </h1>
          <p className="spreadsheets-subtitle">
            Inspect live MySQL workspace datasets, upload CSVs, clean records, run AI analysis, and save spreadsheets to your Library.
          </p>
        </div>

        <div className="spreadsheets-header-actions" style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleSaveDatasetToLibrary}
            disabled={currentRows.length === 0}
          >
            <Bookmark size={16} />
            <span>Save to DB Library</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            <span>Upload CSV</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />
        </div>
      </div>

      {/* Live MySQL Database Datasets Selector */}
      <div className="sample-datasets-strip">
        <div className="sample-strip-label">
          <Database size={16} color="#635BFF" />
          <span>{isLoadingDb ? 'Loading MySQL Datasets...' : 'Live MySQL Datasets:'}</span>
        </div>
        <div className="sample-buttons-row">
          {dbDatasets.length === 0 && !isLoadingDb ? (
            <span style={{ fontSize: '12px', color: '#64748B' }}>
              No populated workspace datasets found — upload a CSV to start.
            </span>
          ) : (
            dbDatasets.map((ds) => (
              <button
                key={ds.id}
                type="button"
                className={`sample-btn ${activeDataset.id === ds.id ? 'active' : ''}`}
                onClick={() => selectDataset(ds, true)}
              >
                <span>{ds.name} ({ds.rows.length})</span>
              </button>
            ))
          )}
        </div>
      </div>

      {savedSpreadsheets.length > 0 && (
        <div className="sample-datasets-strip" style={{ marginTop: '-8px' }}>
          <div className="sample-strip-label">
            <Bookmark size={16} color="#059669" />
            <span>Saved in DB Library ({savedSpreadsheets.length}):</span>
          </div>
          <div className="sample-buttons-row">
            {savedSpreadsheets.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sample-btn ${activeDataset.id === item.id ? 'active' : ''}`}
                onClick={() => handleLoadSavedSpreadsheet(item)}
              >
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* AI Data Cleaning Action Panel */}
      <div className="ai-cleaning-panel">
        <div className="cleaning-info-group">
          <div className="cleaning-icon-badge">
            <Sparkles size={22} />
          </div>
          <div>
            <h3 className="cleaning-heading">
              {hasCleaned ? 'Dataset Cleaned & Standardized' : 'Automated Data Cleaning'}
            </h3>
            <div className="cleaning-summary">
              <span>Source: {activeDataset.source}</span>
              <span className="cleaning-tag">{analytics.emptyCells} empty cells detected</span>
              {hasCleaned && (
                <>
                  <span className="cleaning-tag">{cleaningStats.missingValuesFilled} missing filled</span>
                  <span className="cleaning-tag">{cleaningStats.whitespaceTrimmed} trimmed</span>
                  <span className="cleaning-tag">{cleaningStats.duplicatesRemoved} duplicates removed</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="cleaning-actions">
          <button
            type="button"
            className="clean-trigger-btn"
            onClick={handleTriggerCleanData}
            disabled={isCleaningData || currentRows.length === 0}
          >
            {isCleaningData ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                <span>Cleaning Dataset...</span>
              </>
            ) : hasCleaned ? (
              <>
                <CheckCircle2 size={16} />
                <span>Re-Clean Data</span>
              </>
            ) : (
              <>
                <Zap size={16} />
                <span>Clean Data</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPI Metric Summary Scorecards (100% computed from active dataset) */}
      <div className="spreadsheets-kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: '#EEF2FF', color: '#635BFF' }}>
            <Table size={20} />
          </div>
          <div className="kpi-details">
            <span className="kpi-label">Total Records</span>
            <span className="kpi-value">{currentRows.length.toLocaleString()}</span>
            <span className="kpi-trend positive">{activeDataset.name}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: '#ECFDF5', color: '#059669' }}>
            <Layers size={20} />
          </div>
          <div className="kpi-details">
            <span className="kpi-label">Columns / Features</span>
            <span className="kpi-value">{currentHeaders.length}</span>
            <span className="kpi-trend neutral">Completeness: {analytics.completenessPct}%</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: '#FAF5FF', color: '#9333EA' }}>
            <TrendingUp size={20} />
          </div>
          <div className="kpi-details">
            <span className="kpi-label">
              {analytics.primaryNumericHeader ? `Avg. ${analytics.primaryNumericHeader}` : 'Populated Cells'}
            </span>
            <span className="kpi-value">
              {analytics.primaryNumericHeader
                ? formatMetricNumber(analytics.numericAvg, analytics.primaryIsCurrency)
                : analytics.nonEmptyCells.toLocaleString()}
            </span>
            <span className="kpi-trend neutral">
              {analytics.primaryNumericHeader ? `Across ${currentRows.length} rows` : `of ${analytics.totalCells} total cells`}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box" style={{ background: '#FEF3C7', color: '#D97706' }}>
            <DollarSign size={20} />
          </div>
          <div className="kpi-details">
            <span className="kpi-label">
              {analytics.primaryNumericHeader ? `Total ${analytics.primaryNumericHeader}` : 'Category Groups'}
            </span>
            <span className="kpi-value">
              {analytics.primaryNumericHeader
                ? formatMetricNumber(analytics.numericSum, analytics.primaryIsCurrency)
                : analytics.breakdownItems.length}
            </span>
            <span className="kpi-trend positive">Live Computed</span>
          </div>
        </div>
      </div>

      {/* Natural Language Prompt & Ask AI Query Bar */}
      <form onSubmit={handleRunAiQuery} className="data-ai-query-bar">
        <Sparkles size={18} color="#635BFF" />
        <input
          type="text"
          className="query-input-field"
          placeholder="Ask AI about this dataset..."
          value={customAiQuery}
          onChange={(e) => setCustomAiQuery(e.target.value)}
        />
        <button
          type="submit"
          className="query-submit-btn"
          disabled={isAnalyzingQuery || !customAiQuery.trim() || currentRows.length === 0}
        >
          {isAnalyzingQuery ? (
            <>
              <RefreshCw size={14} className="animate-spin" />
              <span>Analyzing...</span>
            </>
          ) : (
            <>
              <span>Run Analysis</span>
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </form>

      {/* Custom AI Analysis Result Card */}
      {customAnalysisAnswer && (
        <div className="ai-analysis-card">
          <div className="analysis-header">
            <div className="analysis-title">
              <Sparkles size={16} color="#635BFF" />
              <span>AI Data Synthesis &amp; Strategic Findings</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSaveAnalysisToLibrary}
            >
              <Bookmark size={14} />
              <span>Save to Library</span>
            </button>
          </div>
          <div className="analysis-content">
            <div style={{ whiteSpace: 'pre-line' }}>{customAnalysisAnswer}</div>
          </div>
        </div>
      )}

      {/* Workspace Multi-Tab Navigator */}
      <div className="spreadsheets-nav-tabs">
        <button
          type="button"
          className={`sheet-tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <BarChart3 size={16} />
          <span>Interactive Dashboard</span>
        </button>

        <button
          type="button"
          className={`sheet-tab-btn ${activeTab === 'summary' ? 'active' : ''}`}
          onClick={() => setActiveTab('summary')}
        >
          <PieChart size={16} />
          <span>Summary Breakdown ({analytics.breakdownItems.length})</span>
        </button>

        <button
          type="button"
          className={`sheet-tab-btn ${activeTab === 'raw' ? 'active' : ''}`}
          onClick={() => setActiveTab('raw')}
        >
          <Table size={16} />
          <span>Raw Data Grid ({currentRows.length})</span>
        </button>

        <button
          type="button"
          className={`sheet-tab-btn ${activeTab === 'cleaning' ? 'active' : ''}`}
          onClick={() => setActiveTab('cleaning')}
        >
          <CheckCircle2 size={16} />
          <span>Cleaning Audit Log</span>
        </button>
      </div>

      {/* TAB 1: DYNAMIC INTERACTIVE DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="dashboard-visuals-grid">
          <div className="chart-card">
            <div className="chart-card-header">
              <h3 className="chart-card-title">
                <BarChart3 size={17} color="#635BFF" />
                <span>
                  {analytics.primaryNumericHeader
                    ? `${analytics.primaryNumericHeader} by ${analytics.labelHeader || 'Record'}`
                    : 'Dataset Metric Chart'}
                </span>
              </h3>
              <span className="badge badge-primary">{activeDataset.source}</span>
            </div>

            {analytics.barItems.length === 0 ? (
              <div style={{ padding: '48px 16px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
                {currentRows.length === 0
                  ? 'No rows loaded. Select a MySQL dataset or upload a CSV file.'
                  : 'No numeric columns detected in this dataset for bar charting.'}
              </div>
            ) : (
              <div className="chart-stage">
                {analytics.barItems.map((bar, idx) => {
                  const pct = Math.max(12, Math.round((bar.value / analytics.maxBarVal) * 92));
                  return (
                    <div key={`${bar.label}-${idx}`} className="chart-bar-group">
                      <div
                        className="chart-bar"
                        style={{
                          height: `${pct}%`,
                          background: CHART_COLORS[idx % CHART_COLORS.length]
                        }}
                      >
                        <span className="chart-bar-value">
                          {formatMetricNumber(bar.value, analytics.primaryIsCurrency)}
                        </span>
                      </div>
                      <span className="chart-bar-label" title={bar.label}>{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="chart-card">
            <div className="chart-card-header">
              <h3 className="chart-card-title">
                <PieChart size={17} color="#059669" />
                <span>Distribution by {analytics.categoryHeader || 'Category'}</span>
              </h3>
              <span className="badge badge-success">{currentRows.length} Records</span>
            </div>

            {analytics.breakdownItems.length === 0 ? (
              <div style={{ padding: '48px 16px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
                No categorical breakdown available.
              </div>
            ) : (
              <div className="share-breakdown-list" style={{ marginTop: '10px' }}>
                {analytics.breakdownItems.slice(0, 6).map((item) => (
                  <div key={item.name} className="share-item">
                    <div className="share-meta">
                      <span>{item.name} ({item.count} rows)</span>
                      <strong>{item.percent}%</strong>
                    </div>
                    <div className="share-progress-track">
                      <div className="share-progress-fill" style={{ width: `${item.percent}%`, background: item.color }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DYNAMIC PIVOT SUMMARY BREAKDOWN */}
      {activeTab === 'summary' && (
        <div className="chart-card">
          <div className="chart-card-header">
            <h3 className="chart-card-title">
              <Layers size={17} color="#635BFF" />
              <span>Pivot Summary by {analytics.categoryHeader || 'Group'}</span>
            </h3>
            <span className="badge badge-neutral">Computed from Loaded Rows</span>
          </div>

          <div className="data-table-wrapper" style={{ marginTop: '12px' }}>
            <table className="spreadsheets-table">
              <thead>
                <tr>
                  <th>{analytics.categoryHeader || 'Group'}</th>
                  <th>Record Count</th>
                  <th>Share %</th>
                  {analytics.primaryNumericHeader && (
                    <>
                      <th>Total {analytics.primaryNumericHeader}</th>
                      <th>Avg {analytics.primaryNumericHeader}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {analytics.breakdownItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: '#64748B' }}>
                      No dataset loaded to summarize.
                    </td>
                  </tr>
                ) : (
                  analytics.breakdownItems.map((grp) => (
                    <tr key={grp.name}>
                      <td><strong>{grp.name}</strong></td>
                      <td>{grp.count}</td>
                      <td><span className="badge badge-primary">{grp.percent}%</span></td>
                      {analytics.primaryNumericHeader && (
                        <>
                          <td>{formatMetricNumber(grp.numericSum, analytics.primaryIsCurrency)}</td>
                          <td>{formatMetricNumber(grp.numericAvg, analytics.primaryIsCurrency)}</td>
                        </>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RAW DATA GRID */}
      {activeTab === 'raw' && (
        <div className="data-table-container">
          <div className="data-table-toolbar">
            <div className="table-search-box">
              <Search size={15} color="#64748B" />
              <input
                type="text"
                placeholder="Search spreadsheet rows..."
                value={searchTableQuery}
                onChange={(e) => setSearchTableQuery(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={currentRows.length === 0}
                onClick={() => {
                  const csvContent = [
                    currentHeaders.join(','),
                    ...currentRows.map((row) =>
                      currentHeaders.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
                    )
                  ].join('\n');
                  const blob = new Blob([csvContent], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = activeDataset.filename;
                  a.click();
                  showToast('Exported dataset to CSV', 'success');
                }}
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="data-table-wrapper">
            <table className="spreadsheets-table">
              <thead>
                <tr>
                  {currentHeaders.map((header, idx) => (
                    <th key={idx}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, currentHeaders.length)} style={{ textAlign: 'center', padding: '32px', color: '#64748B' }}>
                      No matching rows found.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {currentHeaders.map((header, cIdx) => (
                        <td key={cIdx}>{row[header] !== undefined && row[header] !== null ? String(row[header]) : ''}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <span>Showing {filteredRows.length} of {currentRows.length} rows</span>
            <span>Source: {activeDataset.source}</span>
          </div>
        </div>
      )}

      {/* TAB 4: REAL DATA CLEANING AUDIT LOG */}
      {activeTab === 'cleaning' && (
        <div className="chart-card">
          <div className="chart-card-header">
            <h3 className="chart-card-title">
              <CheckCircle2 size={17} color="#059669" />
              <span>Data Cleaning &amp; Quality Audit</span>
            </h3>
            <span className={`badge ${hasCleaned ? 'badge-success' : 'badge-neutral'}`}>
              {hasCleaned ? `Cleaned at ${cleaningStats.cleanedAt}` : 'Not Cleaned Yet'}
            </span>
          </div>

          {!hasCleaned ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
              Click <strong>Clean Data</strong> above to run whitespace trimming, empty-cell normalization, and deduplication on the loaded dataset. Currently detected empty cells: <strong>{analytics.emptyCells}</strong>.
            </div>
          ) : (
            <div className="share-breakdown-list" style={{ marginTop: '12px' }}>
              <div style={{ background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                <strong style={{ color: '#059669' }}>✓ Empty Cells Normalized:</strong>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                  Filled {cleaningStats.missingValuesFilled} empty cells with N/A across {currentHeaders.length} columns.
                </p>
              </div>

              <div style={{ background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                <strong style={{ color: '#059669' }}>✓ Whitespace Sanitization:</strong>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                  Trimmed leading/trailing whitespace on {cleaningStats.whitespaceTrimmed} cells.
                </p>
              </div>

              <div style={{ background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                <strong style={{ color: '#059669' }}>✓ Exact Row Deduplication:</strong>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748B' }}>
                  Removed {cleaningStats.duplicatesRemoved} duplicate rows; {currentRows.length} unique rows retained.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
