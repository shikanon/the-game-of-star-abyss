import type { SpeciesBlueprint } from '../game/types'

/**
 * This version is part of the visual asset identity. Changing it deliberately
 * creates a new generation rather than silently reusing a differently styled
 * sheet for the same species blueprint.
 */
export const CHARACTER_SPRITE_PROMPT_VERSION = 'character-sheet-v3' as const

export type CharacterPromptSpec = {
  version: typeof CHARACTER_SPRITE_PROMPT_VERSION
  prompt: string
  preview: string
  hash: string
}

/**
 * Builds the only prompt accepted by the BFF. The player chooses authored
 * components; free-form client text never reaches the image provider.
 */
export function buildCharacterSpritePrompt(blueprint: SpeciesBlueprint): CharacterPromptSpec {
  const prompt = [
    'Create a production-ready 2D game character animation sprite sheet for the science-fiction civilization game Star Abyss.',
    `Founder species name: ${blueprint.speciesName}.`,
    `Authoritative visual traits: ${blueprint.visualPrompt}.`,
    'Show exactly one consistent full-body character in every panel, three-quarter front view, centered with the same scale and silhouette.',
    'Exactly 25 equal square panels in a clean 5 by 5 grid. Row 1: five-frame breathing idle. Row 2: ready, wind-up, strike, impact, recovery. Row 3: normal, impact, recoil, hit-stun, recovery. Row 4: standing, fatal impact, fall begins, falling, lying still dead. Row 5: relaxed, arms raised, jump, landing cheer, proud victory pose.',
    'The same anatomy, costume, palette, appendages and identity marks must remain visually identical across all 25 panels. Each row is one motion and each column is its consecutive frame.',
    'Stylized dark cosmic biology, crisp readable 2D game silhouette, polished sprite art, restrained lighting, no gore.',
    'Use one continuous flat #06101f deep-navy background across all panels. No white or light studio background, panel borders, labels, text, numbers, logos, watermarks, UI, extra characters, scenery, weapons detached from the character, or cropped limbs.',
  ].join(' ')
  const preview = `${blueprint.tags.join(' · ')}；${blueprint.speciesName}将以统一轮廓输出待机、攻击、受击、死亡与胜利五组动作。`
  return { version: CHARACTER_SPRITE_PROMPT_VERSION, prompt, preview, hash: promptHash(prompt) }
}

function promptHash(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `cp-${(hash >>> 0).toString(36)}`
}
