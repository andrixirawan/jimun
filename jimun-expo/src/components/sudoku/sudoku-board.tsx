import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { shareSudokuUnit, sudokuCells, sudokuDigits, type SudokuEntries, type SudokuPuzzle } from '@/lib/sudoku';

export const SudokuBoard = memo(function SudokuBoard({ entries, puzzle, selected, onSelect }: {
  entries: SudokuEntries;
  puzzle: SudokuPuzzle;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const theme = useTheme();
  const colors = theme.dark
    ? { grid: '#688771', line: '#3c5447', base: '#1b2b23', peer: '#263f31', match: '#345d44', selected: '#477657', entry: '#b7edc0' }
    : { grid: '#52705d', line: '#c8d7ca', base: '#fffdf6', peer: '#edf3e8', match: '#d6ead4', selected: '#acd5af', entry: '#1f6538' };
  const selectedValue = entries[selected].value;

  return (
    <View
      style={[styles.board, { borderColor: colors.grid, backgroundColor: colors.base }]}
    >
      {sudokuDigits.map((digit) => (
        <View key={digit} style={styles.row}>
          {sudokuCells.slice((digit - 1) * 9, digit * 9).map(({ index, row, column }) => {
            const { value, notes } = entries[index];
            const given = puzzle.givens[index] !== 0;
            const wrong = value !== 0 && value !== puzzle.solution[index];
            const active = selected === index;
            const matches = value !== 0 && value === selectedValue;
            const strongRight = column === 2 || column === 5;
            const strongBottom = row === 2 || row === 5;
            const noteDigits = sudokuDigits.filter((note) => notes & (1 << (note - 1)));
            const description = value
              ? `${value}${given ? ', angka awal' : wrong ? ', salah' : ''}`
              : noteDigits.length ? `catatan ${noteDigits.join(', ')}` : 'kosong';
            const backgroundColor = active ? colors.selected
              : wrong ? theme.errorSurface : matches ? colors.match
              : shareSudokuUnit(index, selected) ? colors.peer : colors.base;

            return (
              <TapTarget
                key={index}
                accessibilityLabel={`Baris ${row + 1}, kolom ${column + 1}, ${description}`}
                accessibilityState={{ selected: active }}
                onPress={() => onSelect(index)}
                style={[
                  styles.cell,
                  {
                    backgroundColor,
                    borderRightColor: strongRight ? colors.grid : colors.line,
                    borderBottomColor: strongBottom ? colors.grid : colors.line,
                    borderRightWidth: column === 8 ? 0 : strongRight ? 2 : StyleSheet.hairlineWidth,
                    borderBottomWidth: row === 8 ? 0 : strongBottom ? 2 : StyleSheet.hairlineWidth,
                  },
                ]}
              >
                {active && <View pointerEvents="none" style={[styles.selection, { borderColor: colors.grid }]} />}
                {value !== 0 ? (
                  <Text
                    allowFontScaling={false}
                    className="text-[21px] tabular-nums"
                    style={{ color: wrong ? theme.errorText : given ? theme.text : colors.entry, fontWeight: given ? '700' : '600' }}
                  >
                    {value}
                  </Text>
                ) : notes !== 0 && (
                  <View style={styles.notes} pointerEvents="none">
                    {sudokuDigits.map((note) => (
                      <View key={note} style={styles.note}>
                        <Text allowFontScaling={false} style={[styles.noteText, { color: theme.text }]}>
                          {notes & (1 << (note - 1)) ? note : ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </TapTarget>
            );
          })}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  board: { width: '100%', aspectRatio: 1, borderWidth: 2, borderRadius: 9, overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  selection: { ...StyleSheet.absoluteFill, borderWidth: 2 },
  notes: { position: 'absolute', top: 2, bottom: 2, left: 1, right: 1, flexDirection: 'row', flexWrap: 'wrap' },
  note: { width: '33.33%', height: '33.33%', alignItems: 'center', justifyContent: 'center' },
  noteText: { fontSize: 9, lineHeight: 10, includeFontPadding: false, fontWeight: '600' },
});
