/**
 * The class levels a batch of this school can have: its grade classes
 * ("8th" … "12th") as numbers, mirroring the API's check. An edited batch keeps
 * its own level even if the school no longer offers it. Before the school's
 * classes load (`schoolClasses` undefined), every level.
 */
export function batchClassOptions(schoolClasses: string[] | undefined, allLevels: number[], current?: number | null): number[] {
  if (!schoolClasses) return allLevels
  const levels = allLevels.filter((level) => schoolClasses.includes(`${level}th`))
  if (current != null && !levels.includes(current)) levels.push(current)
  return levels.sort((a, b) => a - b)
}
