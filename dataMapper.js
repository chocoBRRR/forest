/**
 * dataMapper.js
 * Transforms raw 2D financial data into vertex height arrays for the 3D surface.
 *
 * Convention:
 *   rawData[day][category]   → input  (e.g. 25 × 4)
 *   heights[surfRow][surfCol] → output (surfRows = category axis, surfCols = day axis)
 */

const DataMapper = (function () {

  /**
   * Bilinear interpolation: resample a src grid to a target size.
   * src[srcRow][srcCol] → out[targetRow][targetCol]
   */
  function _bilinear(src, srcRows, srcCols, targetRows, targetCols) {
    const out = [];
    for (let tr = 0; tr < targetRows; tr++) {
      out[tr] = [];
      const sr  = (tr / (targetRows - 1)) * (srcRows - 1);
      const sr0 = Math.floor(sr);
      const sr1 = Math.min(sr0 + 1, srcRows - 1);
      const dr  = sr - sr0;

      for (let tc = 0; tc < targetCols; tc++) {
        const sc  = (tc / (targetCols - 1)) * (srcCols - 1);
        const sc0 = Math.floor(sc);
        const sc1 = Math.min(sc0 + 1, srcCols - 1);
        const dc  = sc - sc0;

        const v00 = src[sr0][sc0], v01 = src[sr0][sc1];
        const v10 = src[sr1][sc0], v11 = src[sr1][sc1];

        out[tr][tc] =
          v00 * (1 - dr) * (1 - dc) +
          v01 * (1 - dr) *      dc  +
          v10 *      dr  * (1 - dc) +
          v11 *      dr  *      dc;
      }
    }
    return out;
  }

  /**
   * Normalize all values in a 2D grid to [0, maxHeight].
   */
  function _normalize(grid, maxHeight) {
    const flat  = grid.flat();
    const min   = Math.min(...flat);
    const max   = Math.max(...flat);
    const range = max - min || 1;
    return grid.map(row => row.map(v => ((v - min) / range) * maxHeight));
  }

  /**
   * Map financial data to surface vertex heights.
   *
   * @param {number[][]} rawData   - rawData[day][category], e.g. 25 × 4
   * @param {number} surfRows      - mesh vertices along Z (category direction)
   * @param {number} surfCols      - mesh vertices along X (day direction)
   * @param {number} maxHeight     - maximum Y displacement in Three.js units
   * @returns {number[][]}         - heights[surfRow][surfCol]
   */
  function mapToSurface(rawData, surfRows, surfCols, maxHeight = 3.5) {
    const srcDays = rawData.length;       // rows = days
    const srcCats = rawData[0].length;    // cols = categories

    // Transpose: we need src[category][day] because
    // in the mesh, rows map to the category axis (Z) and cols to the day axis (X).
    const transposed = Array.from({ length: srcCats }, (_, c) =>
      rawData.map(dayRow => dayRow[c])
    );
    // transposed[cat][day]: shape srcCats × srcDays

    // Bilinearly upsample to surface resolution
    const interp = _bilinear(transposed, srcCats, srcDays, surfRows, surfCols);

    // Normalize to [0, maxHeight]
    return _normalize(interp, maxHeight);
  }

  /**
   * Linear interpolation between two height grids (same dimensions).
   * Useful for manual tweening outside the surface's own lerp.
   */
  function lerpGrids(a, b, t) {
    return a.map((row, r) => row.map((v, c) => v + (b[r][c] - v) * t));
  }

  return { mapToSurface, lerpGrids };

})();
