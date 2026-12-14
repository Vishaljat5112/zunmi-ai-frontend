import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BusinessWorkspacePage } from '../../pages/business/BusinessWorkspacePage';
import {
  apiClient,
  type CrmActivity,
  type CrmContact,
  type CrmDeal,
  type CrmMetrics,
  type CrmProject,
  type CrmTask
} from '../../services/apiClient';
import { createMockAppContext, createMockUser, ROUTER_FUTURE_FLAGS } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

const SAMPLE_METRICS: CrmMetrics = {
  totalPipelineValue: 75000,
  wonDealsValue: 25000,
  wonDealsCount: 1,
  activeDealsCount: 2,
  lostDealsCount: 0,
  winRatePercentage: 50,
  averageLeadScore: 84,
  newLeadsCount: 1,
  totalContactsCount: 2,
  totalPartnersCount: 1,
  totalLeadEstimatedValue: 30000,
  stageDistribution: {
    PROPOSAL: { count: 1, value: 50000 },
    WON: { count: 1, value: 25000 }
  }
};

const SAMPLE_CONTACTS: CrmContact[] = [
  {
    id: 'cnt_1',
    tenantId: 'ten_1',
    userId: 'usr_1',
    firstName: 'Alice',
    lastName: 'Ng',
    name: 'Alice Ng',
    email: 'alice@acme.test',
    company: 'Acme Corp',
    jobTitle: 'CEO',
    type: 'LEAD',
    status: 'NEW',
    score: 85,
    source: 'MANUAL',
    estimatedValue: 12000,
    createdAt: '2026-12-08T00:00:00Z'
  },
  {
    id: 'cnt_2',
    tenantId: 'ten_1',
    userId: 'usr_1',
    firstName: 'Bob',
    lastName: 'Lee',
    name: 'Bob Lee',
    email: 'bob@beta.test',
    company: 'Beta Labs',
    jobTitle: 'VP Sales',
    type: 'CUSTOMER',
    status: 'QUALIFIED',
    score: 65,
    source: 'CSV',
    estimatedValue: 18000,
    createdAt: '2026-12-07T00:00:00Z'
  },
  {
    id: 'prt_1',
    tenantId: 'ten_1',
    userId: 'usr_1',
    firstName: 'Clara',
    lastName: 'Vance',
    name: 'Clara Vance',
    email: 'clara@northstar.test',
    company: 'NorthStar Partners',
    type: 'PARTNER',
    status: 'ACTIVE',
    score: 90,
    source: 'REFERRAL',
    estimatedValue: 45000,
    partnerTier: 'Gold',
    createdAt: '2026-12-06T00:00:00Z'
  }
];

const SAMPLE_DEALS: CrmDeal[] = [
  {
    id: 'deal_1',
    tenantId: 'ten_1',
    userId: 'usr_1',
    contactId: 'cnt_1',
    contactName: 'Alice Ng',
    contactCompany: 'Acme Corp',
    title: 'Enterprise Renewal',
    value: 50000,
    currency: 'USD',
    stage: 'PROPOSAL',
    probability: 75,
    expectedCloseDate: '2026-12-30',
    createdAt: '2026-12-05T00:00:00Z'
  },
  {
    id: 'deal_2',
    tenantId: 'ten_1',
    userId: 'usr_1',
    contactId: 'cnt_2',
    contactName: 'Bob Lee',
    contactCompany: 'Beta Labs',
    title: 'Annual Platform Deal',
    value: 25000,
    currency: 'USD',
    stage: 'WON',
    probability: 100,
    expectedCloseDate: '2026-12-20',
    createdAt: '2026-12-04T00:00:00Z'
  }
];

const SAMPLE_ACTIVITIES: CrmActivity[] = [
  {
    id: 'act_1',
    tenantId: 'ten_1',
    userId: 'usr_1',
    contactId: 'cnt_1',
    contactName: 'Alice Ng',
    contactCompany: 'Acme Corp',
    activityType: 'CALL',
    title: 'Discovery Call',
    description: 'Reviewed rollout timeline',
    createdAt: '2026-12-09T10:00:00Z'
  },
  {
    id: 'act_2',
    tenantId: 'ten_1',
    userId: 'usr_1',
    activityType: 'NOTE',
    title: 'Internal Pricing Note',
    description: 'Approved 10% multi-year discount',
    createdAt: '2026-12-08T10:00:00Z'
  }
];

const SAMPLE_TASKS: CrmTask[] = [
  {
    id: 'tsk_1',
    tenantId: 'ten_1',
    userId: 'usr_1',
    relatedType: 'PROJECT',
    relatedId: 'proj_1',
    title: 'Prepare kickoff deck',
    priority: 'HIGH',
    status: 'PENDING',
    createdAt: '2026-12-09T00:00:00Z'
  }
];

const SAMPLE_PROJECTS: CrmProject[] = [
  {
    id: 'proj_1',
    tenantId: 'ten_1',
    userId: 'usr_1',
    name: 'Q4 Expansion',
    category: 'Product Launch',
    status: 'IN_PROGRESS',
    dueDate: '2026-12-28',
    progress: 50,
    description: 'Rollout across regional accounts',
    tasksCount: 1,
    completedTasksCount: 0,
    tasks: SAMPLE_TASKS,
    createdAt: '2026-12-05T00:00:00Z'
  }
];

function stubDefaultCrmApis(overrides?: {
  metrics?: CrmMetrics;
  contacts?: CrmContact[];
  deals?: CrmDeal[];
  activities?: CrmActivity[];
  projects?: CrmProject[];
  enabled?: boolean;
}) {
  vi.spyOn(apiClient, 'getCrmMetrics').mockResolvedValue({
    success: true,
    metrics: overrides?.metrics ?? SAMPLE_METRICS
  });
  vi.spyOn(apiClient, 'getCrmContacts').mockResolvedValue({
    success: true,
    contacts: overrides?.contacts ?? SAMPLE_CONTACTS,
    total: (overrides?.contacts ?? SAMPLE_CONTACTS).length
  });
  vi.spyOn(apiClient, 'getCrmDeals').mockResolvedValue({
    success: true,
    deals: overrides?.deals ?? SAMPLE_DEALS,
    count: (overrides?.deals ?? SAMPLE_DEALS).length
  });
  vi.spyOn(apiClient, 'getCrmActivities').mockResolvedValue({
    success: true,
    activities: overrides?.activities ?? SAMPLE_ACTIVITIES,
    count: (overrides?.activities ?? SAMPLE_ACTIVITIES).length
  });
  vi.spyOn(apiClient, 'getCrmProjects').mockResolvedValue({
    success: true,
    projects: overrides?.projects ?? SAMPLE_PROJECTS,
    count: (overrides?.projects ?? SAMPLE_PROJECTS).length
  });
  vi.spyOn(apiClient, 'getCrmStatus').mockResolvedValue({
    success: true,
    enabled: overrides?.enabled ?? true,
    module: 'CRM_NERGY'
  });
}

function renderBusinessPage(initialPath = '/business/overview') {
  return render(
    <MemoryRouter initialEntries={[initialPath]} future={ROUTER_FUTURE_FLAGS}>
      <Routes>
        <Route path="/business/:section" element={<BusinessWorkspacePage />} />
        <Route path="/business" element={<BusinessWorkspacePage />} />
        <Route path="/user/dashboard" element={<div>User Dashboard Target</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('CRM Module (BusinessWorkspacePage)', () => {
  let mockShowToast: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockShowToast = vi.fn();
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'usr_1', fullName: 'QA Business', email: 'biz@zunme.test', role: 'USER' }),
        showToast: mockShowToast
      })
    );
  });

  describe('Initial Rendering, Hydration & Module Gate', () => {
    it('hydrates overview metrics and projects without N+1 getCrmProjectById calls or fetch warnings', async () => {
      stubDefaultCrmApis();
      const warnSpy = vi.spyOn(console, 'warn');
      const getByIdSpy = vi.spyOn(apiClient, 'getCrmProjectById');

      renderBusinessPage('/business/overview');

      await waitFor(() => {
        expect(screen.getByText('1 Active Business Projects')).toBeInTheDocument();
        expect(screen.getByText(/CRM Projects \(2 Active Deals\)/i)).toBeInTheDocument();
      });

      expect(apiClient.getCrmProjects).toHaveBeenCalled();
      expect(getByIdSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('handles CRM project & sub-call rejections gracefully without real fetch leakage', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(apiClient, 'getCrmMetrics').mockRejectedValue(new Error('Metrics down'));
      vi.spyOn(apiClient, 'getCrmContacts').mockRejectedValue(new Error('Contacts down'));
      vi.spyOn(apiClient, 'getCrmDeals').mockRejectedValue(new Error('Deals down'));
      vi.spyOn(apiClient, 'getCrmActivities').mockRejectedValue(new Error('Activities down'));
      vi.spyOn(apiClient, 'getCrmProjects').mockRejectedValue(new Error('CRM unavailable'));
      vi.spyOn(apiClient, 'getCrmStatus').mockResolvedValue({ success: true, enabled: true, module: 'CRM_NERGY' });

      renderBusinessPage('/business/projects');

      expect(await screen.findByText('No Database Projects Found')).toBeInTheDocument();
      expect(screen.getByText('Small Business & Team Workspace')).toBeInTheDocument();
      expect(warnSpy).toHaveBeenCalledWith('[BusinessWorkspacePage] fetchProjects warning:', 'CRM unavailable');
      expect(warnSpy).not.toHaveBeenCalledWith('[BusinessWorkspacePage] fetchProjects warning:', 'fetch failed');
    });

    it('blocks USER when CRM module is disabled and allows ADMIN override', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis({ enabled: false });

      const { unmount } = renderBusinessPage('/business/crm');

      expect(await screen.findByText('CRM nErgy Module Temporarily Disabled')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /return to dashboard/i }));
      expect(await screen.findByText('User Dashboard Target')).toBeInTheDocument();
      unmount();

      mockUseApp.mockReturnValue(
        createMockAppContext({
          user: createMockUser({ role: 'ADMIN' }),
          showToast: mockShowToast
        })
      );
      stubDefaultCrmApis({ enabled: false });

      renderBusinessPage('/business/crm');
      expect(await screen.findByText('nErgy CRM Enterprise Bridge: Synchronized')).toBeInTheDocument();
    });
  });

  describe('Contacts, Partners, Deals & Search/Filtering', () => {
    it('renders KPI cards, contacts, deals, and partners tabs and filters by search and status', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();

      renderBusinessPage('/business/crm');

      expect(await screen.findByText('Alice Ng')).toBeInTheDocument();
      expect(screen.getByText('Bob Lee')).toBeInTheDocument();
      expect(screen.getByText('$75,000')).toBeInTheDocument();
      expect(screen.getByText('2 Deals')).toBeInTheDocument();
      expect(screen.getByText('84 / 100')).toBeInTheDocument();

      // Search contacts
      const searchInput = screen.getByPlaceholderText('Search contacts...');
      await user.type(searchInput, 'Alice');
      expect(screen.getByText('Alice Ng')).toBeInTheDocument();
      expect(screen.queryByText('Bob Lee')).not.toBeInTheDocument();

      // Status filter
      await user.clear(searchInput);
      const statusSelect = screen.getByDisplayValue('All Statuses');
      await user.selectOptions(statusSelect, 'QUALIFIED');
      expect(screen.queryByText('Alice Ng')).not.toBeInTheDocument();
      expect(screen.getByText('Bob Lee')).toBeInTheDocument();

      // Switch to Sales Deals Pipeline sub-tab
      await user.click(screen.getByRole('button', { name: /sales deals pipeline \(2\)/i }));
      expect(screen.getByText('Enterprise Renewal')).toBeInTheDocument();
      expect(screen.getByText('Annual Platform Deal')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /convert to project/i })).toBeInTheDocument();

      // Switch to Partners Directory sub-tab
      await user.click(screen.getByRole('button', { name: /partners directory \(1\)/i }));
      expect(screen.getByText('NorthStar Partners')).toBeInTheDocument();
      expect(screen.getByText('Gold')).toBeInTheDocument();
    });

    it('renders empty states when CRM returns no contacts or deals', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis({ contacts: [], deals: [], activities: [] });

      renderBusinessPage('/business/crm');

      expect(await screen.findByText('No contacts found')).toBeInTheDocument();
      expect(screen.getByText('No communication activities logged yet')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /sales deals pipeline \(0\)/i }));
      expect(screen.getByText('No deals in pipeline')).toBeInTheDocument();
    });
  });

  describe('CRM CRUD, Modals & Workflows', () => {
    it('captures a new contact via modal and refreshes CRM data', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const createSpy = vi.spyOn(apiClient, 'createCrmContact').mockResolvedValueOnce({
        success: true,
        contact: {
          ...SAMPLE_CONTACTS[0],
          id: 'cnt_new',
          firstName: 'Jordan',
          lastName: 'Miller',
          name: 'Jordan Miller',
          email: 'jordan@techcorp.test',
          company: 'TechCorp'
        }
      });

      renderBusinessPage('/business/crm');
      await screen.findByText('Alice Ng');

      await user.click(screen.getByRole('button', { name: /capture contact/i }));
      const modal = screen.getByText('Capture Contact to CRM').closest('.dashboard-modal-container') as HTMLElement;

      await user.type(within(modal).getByPlaceholderText('e.g. Jordan Miller'), 'Jordan Miller');
      await user.type(within(modal).getByPlaceholderText('jordan@enterpriseco.com'), 'jordan@techcorp.test');
      await user.type(within(modal).getByPlaceholderText('e.g. TechCorp Solutions'), 'TechCorp');
      await user.click(within(modal).getByRole('button', { name: /save to crm database/i }));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            firstName: 'Jordan',
            lastName: 'Miller',
            email: 'jordan@techcorp.test',
            company: 'TechCorp',
            type: 'LEAD',
            status: 'NEW'
          })
        );
      });
      expect(mockShowToast).toHaveBeenCalledWith('Contact "Jordan Miller" saved to database!', 'success');
      expect(screen.queryByText('Capture Contact to CRM')).not.toBeInTheDocument();
    });

    it('deletes a contact only when window.confirm is accepted', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const confirmSpy = vi.spyOn(window, 'confirm');
      const deleteSpy = vi.spyOn(apiClient, 'deleteCrmContact').mockResolvedValueOnce({
        success: true,
        deletedId: 'cnt_1'
      });

      renderBusinessPage('/business/crm');
      await screen.findByText('Alice Ng');

      const aliceRow = screen.getByText('Alice Ng').closest('tr') as HTMLElement;
      confirmSpy.mockReturnValueOnce(false);
      await user.click(within(aliceRow).getByTitle('Delete contact'));
      expect(deleteSpy).not.toHaveBeenCalled();

      confirmSpy.mockReturnValueOnce(true);
      await user.click(within(aliceRow).getByTitle('Delete contact'));
      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalledWith('cnt_1');
      });
      expect(mockShowToast).toHaveBeenCalledWith('Contact "Alice Ng" deleted.', 'info');
    });

    it('creates a deal, advances its stage, and converts a WON deal into a project', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const createDealSpy = vi.spyOn(apiClient, 'createCrmDeal').mockResolvedValueOnce({
        success: true,
        deal: {
          ...SAMPLE_DEALS[0],
          id: 'deal_new',
          title: 'Global Rollout'
        }
      });
      const stageSpy = vi.spyOn(apiClient, 'updateCrmDealStage').mockResolvedValueOnce({
        success: true,
        deal: { ...SAMPLE_DEALS[0], stage: 'WON', probability: 100 }
      });
      const convertSpy = vi.spyOn(apiClient, 'convertCrmDealToProject').mockResolvedValueOnce({
        success: true,
        project: { ...SAMPLE_PROJECTS[0], id: 'proj_conv', name: 'Annual Platform Deal - Delivery' }
      });

      renderBusinessPage('/business/crm');
      await screen.findByText('Alice Ng');

      // Create Deal
      await user.click(screen.getByRole('button', { name: /new deal/i }));
      const dealModal = screen.getByText('Create Sales Deal Opportunity').closest('.dashboard-modal-container') as HTMLElement;
      await user.type(within(dealModal).getByPlaceholderText('e.g. Acme Corp Enterprise Expansion'), 'Global Rollout');
      await user.click(within(dealModal).getByRole('button', { name: /open deal/i }));

      await waitFor(() => {
        expect(createDealSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Global Rollout',
            value: 15000,
            stage: 'NEW_LEAD'
          })
        );
      });

      // Switch to Deals sub-tab, advance stage, and convert WON deal
      await user.click(screen.getByRole('button', { name: /sales deals pipeline/i }));
      const deal1Row = screen.getByText('Enterprise Renewal').closest('tr') as HTMLElement;
      await user.selectOptions(within(deal1Row).getByRole('combobox'), 'WON');
      await waitFor(() => {
        expect(stageSpy).toHaveBeenCalledWith('deal_1', 'WON');
      });

      const wonRow = screen.getByText('Annual Platform Deal').closest('tr') as HTMLElement;
      await user.click(within(wonRow).getByRole('button', { name: /convert to project/i }));
      await waitFor(() => {
        expect(convertSpy).toHaveBeenCalledWith(
          'deal_2',
          expect.objectContaining({
            projectName: 'Annual Platform Deal - Delivery',
            category: 'Client Project'
          })
        );
      });
      expect(await screen.findByText('Q4 Expansion')).toBeInTheDocument();
    });

    it('logs, filters, and deletes communication activities', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const createActSpy = vi.spyOn(apiClient, 'createCrmActivity').mockResolvedValueOnce({
        success: true,
        activity: {
          ...SAMPLE_ACTIVITIES[0],
          id: 'act_new',
          activityType: 'MEETING',
          title: 'Architecture Review'
        }
      });
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const delActSpy = vi.spyOn(apiClient, 'deleteCrmActivity').mockResolvedValueOnce({
        success: true,
        deletedId: 'act_1'
      });

      renderBusinessPage('/business/crm');
      await screen.findByText('Discovery Call');
      expect(screen.getByText('Internal Pricing Note')).toBeInTheDocument();

      // Filter activities to CALL
      const activityFilter = screen.getByDisplayValue('All Activity Types');
      await user.selectOptions(activityFilter, 'CALL');
      expect(screen.getByText('Discovery Call')).toBeInTheDocument();
      expect(screen.queryByText('Internal Pricing Note')).not.toBeInTheDocument();

      // Log new activity
      await user.click(screen.getByRole('button', { name: /log activity/i }));
      const actModal = screen.getByText('Log Communication Activity').closest('.dashboard-modal-container') as HTMLElement;
      await user.selectOptions(within(actModal).getByDisplayValue(/note \/ memo/i), 'MEETING');
      await user.type(within(actModal).getByPlaceholderText('e.g. Discovery call with Chief Architect'), 'Architecture Review');
      await user.click(within(actModal).getByRole('button', { name: /log activity record/i }));

      await waitFor(() => {
        expect(createActSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            activityType: 'MEETING',
            title: 'Architecture Review'
          })
        );
      });

      // Delete activity
      const callRow = screen.getByText('Discovery Call').closest('div[style*="justify-content: space-between"]') as HTMLElement;
      await user.click(within(callRow).getByTitle('Delete activity record'));
      await waitFor(() => {
        expect(delActSpy).toHaveBeenCalledWith('act_1');
      });
      expect(screen.queryByText('Discovery Call')).not.toBeInTheDocument();
    });

    it('creates projects, adds/toggles/deletes tasks, and deletes projects', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const createProjSpy = vi.spyOn(apiClient, 'createCrmProject').mockResolvedValueOnce({
        success: true,
        project: { ...SAMPLE_PROJECTS[0], id: 'proj_2', name: 'New Launch' }
      });
      const createTaskSpy = vi.spyOn(apiClient, 'createCrmTask').mockResolvedValueOnce({
        success: true,
        task: { ...SAMPLE_TASKS[0], id: 'tsk_2', title: 'QA Signoff', status: 'PENDING' }
      });
      const updateTaskSpy = vi.spyOn(apiClient, 'updateCrmTask').mockResolvedValueOnce({
        success: true,
        task: { ...SAMPLE_TASKS[0], status: 'COMPLETED' }
      });
      const updateProjSpy = vi.spyOn(apiClient, 'updateCrmProject').mockResolvedValue({
        success: true,
        project: { ...SAMPLE_PROJECTS[0], progress: 50 }
      });
      const delTaskSpy = vi.spyOn(apiClient, 'deleteCrmTask').mockResolvedValueOnce({
        success: true,
        deletedId: 'tsk_1'
      });
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const delProjSpy = vi.spyOn(apiClient, 'deleteCrmProject').mockResolvedValueOnce({
        success: true,
        deletedId: 'proj_1'
      });

      renderBusinessPage('/business/projects');
      await screen.findByText('Q4 Expansion');

      // Create project
      await user.type(screen.getByPlaceholderText('New project title...'), 'New Launch');
      await user.click(screen.getByRole('button', { name: /add project/i }));
      await waitFor(() => {
        expect(createProjSpy).toHaveBeenCalledWith(
          expect.objectContaining({ name: 'New Launch', status: 'IN_PROGRESS' })
        );
      });

      // Add task inside Q4 Expansion card
      const projCard = screen.getByText('Q4 Expansion').closest('.glass-panel') as HTMLElement;
      await user.type(within(projCard).getByPlaceholderText('New task...'), 'QA Signoff');
      await user.click(within(projCard).getByRole('button', { name: /^add$/i }));
      await waitFor(() => {
        expect(createTaskSpy).toHaveBeenCalledWith(
          expect.objectContaining({ relatedType: 'PROJECT', relatedId: 'proj_1', title: 'QA Signoff' })
        );
      });
      expect(await within(projCard).findByText('QA Signoff')).toBeInTheDocument();

      // Toggle first task checkbox -> COMPLETED (1/2 = 50% progress update)
      const checkboxes = within(projCard).getAllByRole('checkbox');
      await user.click(checkboxes[0]);
      await waitFor(() => {
        expect(updateTaskSpy).toHaveBeenCalledWith('tsk_1', { status: 'COMPLETED' });
        expect(updateProjSpy).toHaveBeenCalledWith('proj_1', { progress: 50 });
      });

      // Delete first task
      const deleteTaskBtns = within(projCard).getAllByTitle('Delete task');
      await user.click(deleteTaskBtns[0]);
      await waitFor(() => {
        expect(delTaskSpy).toHaveBeenCalledWith('tsk_1');
      });

      // Delete project
      await user.click(within(projCard).getByTitle('Delete project'));
      await waitFor(() => {
        expect(delProjSpy).toHaveBeenCalledWith('proj_1');
      });
      expect(screen.queryByText('Q4 Expansion')).not.toBeInTheDocument();
    });

    it('runs Bestie AI CRM Copilot actions and saves structured prospect to CRM contacts', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const copilotSpy = vi.spyOn(apiClient, 'askCrmCopilot').mockResolvedValueOnce({
        success: true,
        action: 'PROSPECT_RESEARCH',
        response: 'Found decision maker at Starlight AI.',
        structuredProspect: {
          firstName: 'Elena',
          lastName: 'Reyes',
          company: 'Starlight AI',
          email: 'elena@starlight.test',
          role: 'CTO',
          score: 92,
          estimatedValue: 40000
        }
      });
      const createSpy = vi.spyOn(apiClient, 'createCrmContact').mockResolvedValueOnce({
        success: true,
        contact: {
          ...SAMPLE_CONTACTS[0],
          id: 'cnt_prospect',
          firstName: 'Elena',
          lastName: 'Reyes',
          name: 'Elena Reyes',
          company: 'Starlight AI'
        }
      });

      renderBusinessPage('/business/crm');
      await screen.findByText('Alice Ng');

      await user.click(screen.getByRole('button', { name: /bestie ai copilot & research/i }));
      await user.click(screen.getByRole('button', { name: /research starlight ai/i }));

      await waitFor(() => {
        expect(copilotSpy).toHaveBeenCalledWith({
          action: 'PROSPECT_RESEARCH',
          query: 'Starlight AI'
        });
      });
      expect(await screen.findByText('Found decision maker at Starlight AI.')).toBeInTheDocument();
      expect(screen.getByText('Lead Score: 92/100')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /save to crm contacts/i }));
      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            firstName: 'Elena',
            lastName: 'Reyes',
            company: 'Starlight AI',
            email: 'elena@starlight.test',
            type: 'LEAD'
          })
        );
      });
      expect(mockShowToast).toHaveBeenCalledWith(
        'Saved "Elena Reyes" (Starlight AI) to CRM Contacts!',
        'success'
      );
    });

    it('shows feedback when exporting empty CSV and surfaces API error toast on deal failure', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis({ contacts: [], deals: [] });
      vi.spyOn(apiClient, 'createCrmDeal').mockRejectedValueOnce(new Error('Deal quota exceeded'));

      renderBusinessPage('/business/crm');
      await screen.findByText('No contacts found');

      await user.click(screen.getByRole('button', { name: /export csv/i }));
      expect(mockShowToast).toHaveBeenCalledWith('No contacts available to export', 'info');

      await user.click(screen.getByRole('button', { name: /new deal/i }));
      const dealModal = screen.getByText('Create Sales Deal Opportunity').closest('.dashboard-modal-container') as HTMLElement;
      await user.type(within(dealModal).getByPlaceholderText('e.g. Acme Corp Enterprise Expansion'), 'Blocked Deal');
      await user.click(within(dealModal).getByRole('button', { name: /open deal/i }));

      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith('Deal quota exceeded', 'error');
      });
    });
  });

  describe('Real Data Integration (Zero-State Brand, Campaigns, Sync & Support)', () => {
    it('renders "No Brand Saved" fallback instead of dummy "Zunme AI" when no brand or org name exists', async () => {
      stubDefaultCrmApis({
        metrics: { ...SAMPLE_METRICS, averageLeadScore: 0, activeDealsCount: 0 },
        projects: []
      });
      vi.spyOn(apiClient, 'getMyOrganization').mockResolvedValueOnce({ success: true, organization: null } as any);
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValueOnce({ success: true, campaigns: [] } as any);
      mockUseApp.mockReturnValue(
        createMockAppContext({
          user: createMockUser({ id: 'usr_1', fullName: 'QA Business', email: 'biz@zunme.test', role: 'USER' }),
          showToast: mockShowToast,
          libraryItems: [],
          brandProfile: {
            brandName: '',
            tagline: '',
            voiceTone: '',
            targetAudience: '',
            coreValues: '',
            missionStatement: ''
          }
        })
      );

      renderBusinessPage('/business/overview');
      expect(await screen.findByText('No Brand Saved')).toBeInTheDocument();
    });

    it('launches starter ad campaigns via real /ads/campaigns API and shows persisted campaign count', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      vi.spyOn(apiClient, 'getMyOrganization').mockResolvedValueOnce({
        success: true,
        organization: { id: 'org_1', name: 'Northstar Ops' }
      } as any);
      vi.spyOn(apiClient, 'getAdCampaigns').mockResolvedValueOnce({
        success: true,
        campaigns: [{ id: 'camp_existing_1' }]
      } as any);
      const createAdSpy = vi.spyOn(apiClient, 'createAdCampaign').mockResolvedValueOnce({
        success: true,
        campaign: { id: 'camp_new_99' }
      } as any);

      renderBusinessPage('/business/marketing');
      expect(await screen.findByText('1 Saved Campaigns')).toBeInTheDocument();

      const headlineInput = screen.getByPlaceholderText(/Apex Growth \| AI One Stop Shop/i);
      await user.clear(headlineInput);
      await user.type(headlineInput, 'Real DB Search Campaign');
      await user.click(screen.getByRole('button', { name: /1-Click Launch Starter Ad/i }));

      await waitFor(() => {
        expect(createAdSpy).toHaveBeenCalledWith({
          name: 'Real DB Search Campaign',
          objective: 'SEARCH_PPC',
          budgetAmount: 15,
          budgetType: 'DAILY'
        });
      });
      expect(await screen.findByText(/Campaign saved to Zunme Ads database \(ID: camp_new_99\)\./i)).toBeInTheDocument();
      expect(screen.getByText('2 Saved Campaigns')).toBeInTheDocument();
    });

    it('submits Help & Support priority tickets to real support API', async () => {
      const user = userEvent.setup();
      stubDefaultCrmApis();
      const ticketSpy = vi.spyOn(apiClient, 'createSupportTicket').mockResolvedValueOnce({
        success: true,
        ticket: { id: 'tkt_42' }
      } as any);

      renderBusinessPage('/business/support');
      await user.type(
        await screen.findByPlaceholderText(/custom CRM webhook endpoint mapping/i),
        'Need custom webhook mapping'
      );
      await user.type(
        screen.getByPlaceholderText(/Provide context on your workflow/i),
        'Please assist with connecting our CRM webhook endpoint.'
      );
      await user.click(screen.getByRole('button', { name: /Send Priority Ticket/i }));

      await waitFor(() => {
        expect(ticketSpy).toHaveBeenCalledWith({
          subject: 'Need custom webhook mapping',
          category: 'Technical',
          priority: 'High',
          message: 'Please assist with connecting our CRM webhook endpoint.'
        });
      });
      expect(mockShowToast).toHaveBeenCalledWith(
        'Priority ticket tkt_42 saved to support queue!',
        'success'
      );
    });
  });
});
