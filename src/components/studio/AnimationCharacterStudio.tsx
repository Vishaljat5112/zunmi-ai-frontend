import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Download,
  Bookmark,
  RefreshCw,
  Smile,
  Layers,
  Image as ImageIcon,
  AlertCircle,
  Info,
  FileText
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { aiService } from '../../services/aiService';
import { apiClient } from '../../services/apiClient';
import './StudioStyles.css';

export interface AnimatedCharacterPreset {
  id: string;
  name: string;
  archetype: '3D Pixar Mascot' | '2D Anime' | 'Cartoon Comic' | 'Cyberpunk Sci-Fi';
  emoji: string;
  avatarBg: string;
  tagline: string;
  expression: 'Joyful Wink' | 'Friendly Smile' | 'Focused' | 'Confident' | 'Surprised';
  motion: 'Looping Wave' | 'Talking Head & Lip-Sync' | 'Action Walk' | 'Thumbs Up';
  fps: number;
  outfit: string;
}

const PRESET_CHARACTERS: AnimatedCharacterPreset[] = [
  {
    id: 'char-fox',
    name: 'Zunme Fox',
    archetype: '3D Pixar Mascot',
    emoji: '🦊',
    avatarBg: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
    tagline: 'Playful tech guide for explainer reels & creator onboarding',
    expression: 'Joyful Wink',
    motion: 'Looping Wave',
    fps: 30,
    outfit: 'Royal Purple Tech Hoodie & Holographic Sneakers'
  },
  {
    id: 'char-atlas',
    name: 'Atlas-7 Cyber Guide',
    archetype: 'Cyberpunk Sci-Fi',
    emoji: '🤖',
    avatarBg: 'linear-gradient(135deg, #0EA5E9 0%, #0284C7 100%)',
    tagline: 'Holographic narrator for tech deep dives & AI workflows',
    expression: 'Focused',
    motion: 'Talking Head & Lip-Sync',
    fps: 60,
    outfit: 'Neon Luminescent Exosuit & Data Visor'
  },
  {
    id: 'char-aria',
    name: 'Aria Storyteller',
    archetype: '2D Anime',
    emoji: '👩‍🎨',
    avatarBg: 'linear-gradient(135deg, #EC4899 0%, #DB2777 100%)',
    tagline: 'Engaging character for YouTube Shorts, storytimes & education',
    expression: 'Friendly Smile',
    motion: 'Talking Head & Lip-Sync',
    fps: 30,
    outfit: 'Pastel Studio Apron & Creator Headset'
  },
  {
    id: 'char-leo',
    name: 'Leo the Marketer',
    archetype: 'Cartoon Comic',
    emoji: '🦁',
    avatarBg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    tagline: 'High-energy sales coach & social hype mascot',
    expression: 'Confident',
    motion: 'Thumbs Up',
    fps: 24,
    outfit: 'Sharp Tailored Navy Blazer & Golden Tie'
  }
];

export const AnimationCharacterStudio: React.FC = () => {
  const { user, showToast, saveToLibrary } = useApp();

  const [activeCharacter, setActiveCharacter] = useState<AnimatedCharacterPreset>(PRESET_CHARACTERS[0]);
  const [blueprintNotes, setBlueprintNotes] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Real Concept Art Rendering State (/api/images/health & /api/images/generate)
  const [imageEngineHealthy, setImageEngineHealthy] = useState<boolean | null>(null);
  const [imageEngineStatusMsg, setImageEngineStatusMsg] = useState<string | null>(null);
  const [isRenderingConcept, setIsRenderingConcept] = useState<boolean>(false);
  const [renderedConceptUrl, setRenderedConceptUrl] = useState<string | null>(null);
  const [renderedConceptFilename, setRenderedConceptFilename] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

  // Form Controls
  const [charName, setCharName] = useState(PRESET_CHARACTERS[0].name);
  const [charArchetype, setCharArchetype] = useState(PRESET_CHARACTERS[0].archetype);
  const [charExpression, setCharExpression] = useState(PRESET_CHARACTERS[0].expression);
  const [charMotion, setCharMotion] = useState(PRESET_CHARACTERS[0].motion);
  const [charOutfit, setCharOutfit] = useState(PRESET_CHARACTERS[0].outfit);
  const [charFps, setCharFps] = useState(30);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getImageHealth()
      .then((res) => {
        if (cancelled) return;
        const healthy = Boolean(res.comfyUI?.healthy);
        setImageEngineHealthy(healthy);
        setImageEngineStatusMsg(
          healthy ? null : res.comfyUI?.error || 'Local ComfyUI image engine is offline.'
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setImageEngineHealthy(false);
        setImageEngineStatusMsg(
          err instanceof Error ? err.message : 'Unable to reach image generation health endpoint.'
        );
      });

    return () => {
      cancelled = true;
      createdBlobUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore revoke errors
        }
      });
    };
  }, []);

  const handleSelectPreset = (preset: AnimatedCharacterPreset) => {
    setActiveCharacter(preset);
    setCharName(preset.name);
    setCharArchetype(preset.archetype);
    setCharExpression(preset.expression);
    setCharMotion(preset.motion);
    setCharOutfit(preset.outfit);
    setCharFps(preset.fps);
    setBlueprintNotes(null);
    setRenderError(null);
    showToast(`Loaded "${preset.name}" starter character template`, 'info');
  };

  const handleGenerateAnimation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);

    try {
      const res = await aiService.generateCompletion(
        `Draft an animation character blueprint & intro dialogue for:\nName: ${charName}\nArchetype: ${charArchetype}\nExpression: ${charExpression}\nMotion: ${charMotion}\nOutfit: ${charOutfit}\nFPS: ${charFps}`,
        {
          systemPrompt:
            'You are a 3D/2D character animation director. Return a concise character tagline, visual direction, and storyboard note.',
          context: 'ANIMATION_BLUEPRINT'
        }
      );

      if (!res.success || !res.content) {
        throw new Error(res.error || 'AI provider returned an empty character blueprint.');
      }

      const trimmedContent = res.content.trim();
      setBlueprintNotes(trimmedContent);
      setActiveCharacter({
        id: `char-custom-${Date.now()}`,
        name: charName,
        archetype: charArchetype,
        emoji:
          charArchetype === '3D Pixar Mascot'
            ? '🦊'
            : charArchetype === 'Cyberpunk Sci-Fi'
              ? '🤖'
              : charArchetype === '2D Anime'
                ? '👩‍🎨'
                : '🦁',
        avatarBg: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
        tagline: trimmedContent.slice(0, 180),
        expression: charExpression,
        motion: charMotion,
        fps: charFps,
        outfit: charOutfit
      });
      showToast(`Generated "${charName}" character blueprint.`, 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'AI blueprint provider is unavailable. Configure an AI provider to generate blueprints.';
      showToast(msg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRenderConceptArt = async () => {
    if (!user) {
      const msg = 'Please sign in to render character concept art via /api/images/generate.';
      setRenderError(msg);
      showToast(msg, 'warning');
      return;
    }

    setIsRenderingConcept(true);
    setRenderError(null);

    try {
      const prompt = `Character concept art portrait of ${charName}, ${charArchetype} style, ${charExpression} expression, wearing ${charOutfit}, posed for ${charMotion}, clean studio lighting, high detail character sheet`;
      const res = await apiClient.generateImage({
        prompt,
        negativePrompt: 'blurry, low resolution, watermark, distorted, cropped face, text overlay',
        width: 512,
        height: 512
      });

      if (!res.success || !res.image) {
        throw new Error(res.error || 'Concept art rendering failed.');
      }

      let previewUrl = res.image.url;
      if (res.image.filename) {
        try {
          const blob = await apiClient.fetchGeneratedImageBlob(res.image.filename);
          previewUrl = URL.createObjectURL(blob);
          createdBlobUrlsRef.current.push(previewUrl);
        } catch {
          // Fallback to direct image URL if authenticated blob fetch is unavailable
        }
      }

      setRenderedConceptUrl(previewUrl);
      setRenderedConceptFilename(res.image.filename || `${charName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_concept.png`);
      setActiveCharacter((prev) => ({
        ...prev,
        name: charName,
        archetype: charArchetype,
        expression: charExpression,
        motion: charMotion,
        fps: charFps,
        outfit: charOutfit
      }));
      showToast(`Rendered concept art for "${charName}".`, 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Image rendering engine (/api/images/generate) is currently unavailable.';
      setRenderError(msg);
      showToast(msg, 'error');
    } finally {
      setIsRenderingConcept(false);
    }
  };

  const buildBlueprintMarkdown = () => {
    const lines = [
      `# Character Blueprint: ${activeCharacter.name}`,
      '',
      `- **Archetype:** ${activeCharacter.archetype}`,
      `- **Expression:** ${activeCharacter.expression}`,
      `- **Motion Spec:** ${activeCharacter.motion}`,
      `- **Target Pacing:** ${activeCharacter.fps} FPS`,
      `- **Outfit & Aesthetic:** ${activeCharacter.outfit}`,
      `- **Tagline:** ${activeCharacter.tagline}`,
      `- **Rendering Status:** Experimental (Blueprint + Optional Still Concept Art; 3D/MP4 motion requires external GPU video pipeline)`
    ];
    if (blueprintNotes) {
      lines.push('', '## AI Director Storyboard Notes', '', blueprintNotes);
    }
    return lines.join('\n');
  };

  const handleExportBlueprint = () => {
    const markdown = buildBlueprintMarkdown();
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (activeCharacter.name || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}_blueprint.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloaded "${slug}_blueprint.md".`, 'success');
  };

  const handleDownloadConceptArt = () => {
    if (!renderedConceptUrl) return;
    const slug = (activeCharacter.name || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const a = document.createElement('a');
    a.href = renderedConceptUrl;
    a.download = renderedConceptFilename || `${slug}_concept.png`;
    a.click();
    showToast('Concept art download started.', 'success');
  };

  const handleSaveToLibrary = () => {
    saveToLibrary({
      title: `Character Blueprint: ${activeCharacter.name}`,
      contentType: 'RESEARCH',
      previewText: `${activeCharacter.archetype} • Motion: ${activeCharacter.motion} • ${activeCharacter.fps}fps`,
      content: buildBlueprintMarkdown(),
      tags: ['Animation', 'Character Blueprint', 'MultiModal Studio']
    });
    showToast('Saved Character Blueprint to My Library!', 'success');
  };

  return (
    <div className="animation-studio-layout">
      {/* Left Column: Character Configuration Controls */}
      <form onSubmit={handleGenerateAnimation} className="image-controls-panel">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#1E293B', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Smile size={18} color="#7C3AED" />
              <span>Character &amp; Animation Studio</span>
            </h3>
            <span className="badge badge-neutral" style={{ fontSize: '10.5px', fontWeight: 700 }}>
              Experimental
            </span>
          </div>
          <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>
            Draft structured AI character blueprints, storyboard specs, and optional still concept art via Image Engine.
          </p>
        </div>

        {/* Archetype Quick Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
            Starter Character Templates
          </label>
          <div className="character-archetype-grid">
            {PRESET_CHARACTERS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`archetype-btn ${activeCharacter.id === preset.id ? 'active' : ''}`}
                onClick={() => handleSelectPreset(preset)}
              >
                <span className="archetype-emoji">{preset.emoji}</span>
                <span className="archetype-name">{preset.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Character Name */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="anim-char-name" style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
            Character Name
          </label>
          <input
            id="anim-char-name"
            type="text"
            className="input-field"
            value={charName}
            onChange={(e) => setCharName(e.target.value)}
            required
          />
        </div>

        {/* Expression & Pacing Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="anim-char-expression" style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
              Expression
            </label>
            <select
              id="anim-char-expression"
              value={charExpression}
              onChange={(e) => setCharExpression(e.target.value as AnimatedCharacterPreset['expression'])}
              className="input-field"
            >
              <option value="Joyful Wink">Joyful Wink</option>
              <option value="Friendly Smile">Friendly Smile</option>
              <option value="Focused">Focused</option>
              <option value="Confident">Confident</option>
              <option value="Surprised">Surprised</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="anim-char-fps" style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
              Target Pacing
            </label>
            <select
              id="anim-char-fps"
              value={charFps}
              onChange={(e) => setCharFps(Number(e.target.value))}
              className="input-field"
            >
              <option value={24}>24 FPS (Cinematic)</option>
              <option value={30}>30 FPS (Reels/Social)</option>
              <option value={60}>60 FPS (Ultra Smooth)</option>
            </select>
          </div>
        </div>

        {/* Motion Sequence Spec */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="anim-char-motion" style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
            Motion Specification
          </label>
          <select
            id="anim-char-motion"
            value={charMotion}
            onChange={(e) => setCharMotion(e.target.value as AnimatedCharacterPreset['motion'])}
            className="input-field"
          >
            <option value="Looping Wave">Looping Wave &amp; Welcome</option>
            <option value="Talking Head & Lip-Sync">Talking Head &amp; Audio Lip-Sync</option>
            <option value="Action Walk">Hero Action Walk</option>
            <option value="Thumbs Up">Thumbs Up &amp; Confident Pose</option>
          </select>
        </div>

        {/* Outfit & Visual Prompt */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="anim-char-outfit" style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
            Outfit &amp; Aesthetic Details
          </label>
          <textarea
            id="anim-char-outfit"
            className="input-field"
            rows={3}
            value={charOutfit}
            onChange={(e) => setCharOutfit(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isGenerating}
            style={{ justifyContent: 'center' }}
          >
            {isGenerating ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>Generating Character Blueprint...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} />
                <span>Generate Character Blueprint</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn-outline"
            disabled={isRenderingConcept}
            onClick={handleRenderConceptArt}
            style={{ justifyContent: 'center' }}
            title={
              imageEngineHealthy === false
                ? imageEngineStatusMsg || 'Image generation engine is offline'
                : 'Render character still concept art via /api/images/generate'
            }
          >
            {isRenderingConcept ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>Rendering Concept Art...</span>
              </>
            ) : (
              <>
                <ImageIcon size={15} />
                <span>Render Concept Art (Image Engine)</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Right Column: Honest Character Concept & Blueprint Preview */}
      <div className="character-preview-stage">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#1E293B' }}>
                {activeCharacter.name}
              </h3>
              <span
                className={`badge ${imageEngineHealthy ? 'badge-success' : 'badge-neutral'}`}
                style={{ fontSize: '10.5px' }}
              >
                {imageEngineHealthy === null
                  ? 'Checking Image Engine...'
                  : imageEngineHealthy
                    ? 'Concept Art Ready'
                    : 'Blueprint Mode (GPU Offline)'}
              </span>
            </div>
            <span style={{ fontSize: '12.5px', color: '#64748B' }}>
              {activeCharacter.archetype} • {activeCharacter.fps} FPS • {activeCharacter.motion}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSaveToLibrary}
            >
              <Bookmark size={14} />
              <span>Save Blueprint</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleExportBlueprint}
            >
              <Download size={14} />
              <span>Export Blueprint (.md)</span>
            </button>
          </div>
        </div>

        {/* Viewport Canvas: Real Rendered Concept Art or Honest Static Starter Preview */}
        <div className="character-viewport-box">
          <div className="character-canvas-glow" />

          {renderedConceptUrl ? (
            <div
              style={{
                width: '100%',
                height: '100%',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                zIndex: 2,
                boxSizing: 'border-box'
              }}
            >
              <img
                src={renderedConceptUrl}
                alt={`Rendered concept art for ${activeCharacter.name}`}
                style={{
                  maxWidth: '100%',
                  maxHeight: '300px',
                  borderRadius: '12px',
                  objectFit: 'contain',
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)'
                }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleDownloadConceptArt}
              >
                <Download size={13} />
                <span>Download Concept PNG</span>
              </button>
            </div>
          ) : (
            <div className="animated-character-entity">
              <div className="character-avatar-circle" style={{ background: activeCharacter.avatarBg }}>
                <span>{activeCharacter.emoji}</span>
              </div>

              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#1E293B' }}>
                  {activeCharacter.name}
                </div>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#7C3AED',
                    background: '#FFFFFF',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    display: 'inline-block',
                    marginTop: '4px'
                  }}
                >
                  Expression: {activeCharacter.expression}
                </div>
                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '6px' }}>
                  Static Blueprint Preview — No 3D/MP4 Motion Rendered
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Honest Experimental Disclosure Bar (Replaces Fake Playback Scrubber) */}
        <div className="character-playback-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
            <Info size={16} color="#6E56CF" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>
              <strong>Experimental Studio:</strong> Generates AI character blueprints and still concept art via{' '}
              <code>/api/images/generate</code>. Automated 3D rigging and MP4 video loops require an external GPU video renderer.
              {imageEngineHealthy === false && imageEngineStatusMsg ? ` (${imageEngineStatusMsg})` : ''}
            </span>
          </div>
        </div>

        {renderError && (
          <div
            role="alert"
            style={{
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: '10px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '12.5px',
              color: '#991B1B'
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{renderError}</span>
          </div>
        )}

        {blueprintNotes && (
          <div
            style={{
              background: '#FAF9FE',
              border: '1px solid rgba(110, 86, 207, 0.22)',
              borderRadius: '12px',
              padding: '14px 16px'
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#6E56CF', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'uppercase' }}>
              <FileText size={13} />
              <span>AI Character Blueprint &amp; Storyboard Notes</span>
            </div>
            <div style={{ fontSize: '13px', color: '#1E293B', lineHeight: 1.55, whiteSpace: 'pre-wrap', maxHeight: '180px', overflowY: 'auto' }}>
              {blueprintNotes}
            </div>
          </div>
        )}

        {/* Honest Blueprint Specification Summary */}
        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '14px 18px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Layers size={14} color="#635BFF" />
            <span>Character Blueprint Specification</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px' }}>
            <div style={{ background: '#FFFFFF', padding: '8px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
              <strong>Archetype:</strong> <span style={{ color: '#475569' }}>{activeCharacter.archetype}</span>
            </div>
            <div style={{ background: '#FFFFFF', padding: '8px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
              <strong>Motion Spec:</strong> <span style={{ color: '#475569' }}>{activeCharacter.motion}</span>
            </div>
            <div style={{ background: '#FFFFFF', padding: '8px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
              <strong>Target Pacing:</strong> <span style={{ color: '#475569' }}>{activeCharacter.fps} FPS</span>
            </div>
            <div style={{ background: '#FFFFFF', padding: '8px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
              <strong>MP4 Motion:</strong> <span style={{ color: '#D97706' }}>Not Configured</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
