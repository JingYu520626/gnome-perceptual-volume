// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 京羽
//
// Pure math for the perceptual volume mapping. No GNOME imports, so this can
// also be tested with plain Node.js.
//
// Definitions
//   p  slider position fraction (0..1 = normal range, above 1 = amplified)
//   v  "linear" mixer volume fraction; this is what pactl calls 65%, what
//      GNOME Settings shows, and what the stream's volume / max_norm is.
//   k  exponent of the amplitude curve. k = 3 reproduces GNOME/PulseAudio's
//      cubic volume, where amplitude gain = p^3 and v = p.
//
// Perceived loudness (sone) is proportional to amplitude^0.6, and amplitude
// gain is v^3, so GNOME's loudness follows v^1.8. Equal slider steps therefore
// sound very different at the ends.
//
// To make loudness linear in slider position we want loudness ~ p, i.e.
//   amplitude = p^(1/0.6) = p^(5/3)
// and since v = amplitude^(1/3),
//   v = p^(5/9),   p = v^(9/5).
//
// Above 100% (p > 1) we keep GNOME's original cubic mapping (v = p) so
// overamplification behaviour is unchanged.

export const PERCEPTUAL_EXPONENT = 5 / 3;
export const CUBIC_EXPONENT = 3;
export const PERCEPTUAL_SLIDER_EXPONENT = 5 / 9; // 1 / 1.8

/**
 * Map slider position fraction to the mixer's linear volume fraction.
 *
 * @param {number} p slider position fraction (0..1 normal, >1 amplified)
 * @param {number} k amplitude-curve exponent
 * @returns {number} linear volume fraction (3 = +4.77 dB over max)
 */
export function sliderToVolumeFraction(p, k = PERCEPTUAL_EXPONENT) {
    if (!(p > 0))
        return 0;

    if (p > 1)
        return p; // amplified range: keep GNOME/PulseAudio's original mapping

    return p ** (k / 3);
}

/**
 * Inverse of sliderToVolumeFraction().
 *
 * @param {number} v linear volume fraction
 * @param {number} k amplitude-curve exponent
 * @returns {number} slider position fraction
 */
export function volumeFractionToSlider(v, k = PERCEPTUAL_EXPONENT) {
    if (!(v > 0))
        return 0;

    if (v > 1)
        return v; // amplified range: keep GNOME/PulseAudio's original mapping

    return v ** (3 / k);
}

/**
 * Amplitude gain (not the mixer's cubic volume) relative to 100%.
 *
 * @param {number} p slider position fraction
 * @param {number} k amplitude-curve exponent
 * @returns {number} amplitude gain
 */
export function sliderToGain(p, k = PERCEPTUAL_EXPONENT) {
    const v = sliderToVolumeFraction(p, k);
    return v ** 3;
}

/**
 * Gain in dB for a slider position.
 *
 * @param {number} p slider position fraction
 * @param {number} k amplitude-curve exponent
 * @returns {number} dB (0 at 100%, +4.77 dB at 120%)
 */
export function sliderToDb(p, k = PERCEPTUAL_EXPONENT) {
    const gain = sliderToGain(p, k);
    return gain > 0 ? 20 * Math.log10(gain) : -Infinity;
}
