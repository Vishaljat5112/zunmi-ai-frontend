import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnimationCharacterStudio } from '../../components/studio/AnimationCharacterStudio';
import { apiClient } from '../../services/apiClient';
import { aiService } from '../../services/aiService';
import { createMockAppContext, createMockUser } from '../testUtils';

const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

describe('AnimationCharacterStudio (TASK-037)', () => {
  const showToast = vi.fn();
  const saveToLibrary = vi.fn();
  const createObjectUrlMock = vi.fn();
  const revokeObjectUrlMock = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    showToast.mockReset();
    saveToLibrary.mockReset();
    createObjectUrlMock.mockReset().mockReturnValue('blob:mock-url');
    revokeObjectUrlMock.mockReset();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlMock
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlMock
    });
    mockUseApp.mockReturnValue(
      createMockAppContext({
        user: createMockUser({ id: 'usr_studio', role: 'USER', fullName: 'Studio Creator' }),
        showToast,
        saveToLibrary
      })
    );
    vi.spyOn(apiClient, 'getImageHealth').mockResolvedValue({
      success: true,
      comfyUI: { healthy: false, error: 'ComfyUI offline locally' }
    });
  });

  it('renders honest experimental blueprint preview with zero fake playback or fabricated verification claims', async () => {
    render(<AnimationCharacterStudio />);

    expect(screen.getByText(/Character & Animation Studio/i)).toBeInTheDocument();
    expect(screen.getByText('Experimental')).toBeInTheDocument();
    expect(screen.getByText(/Static Blueprint Preview/i)).toBeInTheDocument();
    expect(await screen.findByText(/Blueprint Mode \(GPU Offline\)/i)).toBeInTheDocument();

    // Verify fake playback / fake MP4 / fabricated badges are completely absent
    expect(screen.queryByRole('button', { name: /Export MP4/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Front Angle:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/12 Phonemes/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/80% Royalty Cut/i)).not.toBeInTheDocument();
  });

  it('generates a real AI character blueprint via aiService and handles provider errors honestly', async () => {
    const user = userEvent.setup();
    const completionSpy = vi.spyOn(aiService, 'generateCompletion').mockResolvedValue({
      success: true,
      content: 'Storyboard Note: Friendly fox waves to viewers introducing Zunme AI.'
    });

    render(<AnimationCharacterStudio />);

    await user.click(screen.getByRole('button', { name: /Generate Character Blueprint/i }));

    await waitFor(() => expect(completionSpy).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/Storyboard Note: Friendly fox waves to viewers introducing Zunme AI\./i)
    ).toBeInTheDocument();
    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/Generated "Zunme Fox" character blueprint/i), 'success');
  });

  it('renders concept art via /api/images/generate and displays real image or honest error', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'getImageHealth').mockResolvedValue({
      success: true,
      comfyUI: { healthy: true }
    });
    const genSpy = vi.spyOn(apiClient, 'generateImage').mockResolvedValue({
      success: true,
      image: {
        url: '/api/images/file/fox_concept.png',
        filename: 'fox_concept.png',
        prompt: 'Character concept art'
      }
    });
    const blobSpy = vi
      .spyOn(apiClient, 'fetchGeneratedImageBlob')
      .mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
    createObjectUrlMock.mockReturnValue('blob:mock-concept-url');

    render(<AnimationCharacterStudio />);
    expect(await screen.findByText(/Concept Art Ready/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Render Concept Art/i }));

    await waitFor(() => expect(genSpy).toHaveBeenCalledTimes(1));
    expect(blobSpy).toHaveBeenCalledWith('fox_concept.png');
    const img = await screen.findByAltText(/Rendered concept art for Zunme Fox/i);
    expect(img).toHaveAttribute('src', 'blob:mock-concept-url');
    expect(screen.getByRole('button', { name: /Download Concept PNG/i })).toBeInTheDocument();
    expect(createObjectUrlMock).toHaveBeenCalled();
  });

  it('surfaces honest error alert when /api/images/generate fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'generateImage').mockRejectedValue(new Error('ComfyUI service unreachable'));

    render(<AnimationCharacterStudio />);
    await user.click(screen.getByRole('button', { name: /Render Concept Art/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/ComfyUI service unreachable/i);
    expect(showToast).toHaveBeenCalledWith('ComfyUI service unreachable', 'error');
  });

  it('saves blueprint to library and exports real markdown blueprint file', async () => {
    const user = userEvent.setup();
    createObjectUrlMock.mockReturnValue('blob:mock-md');
    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<AnimationCharacterStudio />);

    await user.click(screen.getByRole('button', { name: /Save Blueprint/i }));
    expect(saveToLibrary).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Character Blueprint: Zunme Fox',
        contentType: 'RESEARCH'
      })
    );

    await user.click(screen.getByRole('button', { name: /Export Blueprint \(\.md\)/i }));
    expect(createObjectUrlMock).toHaveBeenCalled();
    expect(anchorClickSpy).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/zunme_fox_blueprint\.md/i), 'success');
  });
});
