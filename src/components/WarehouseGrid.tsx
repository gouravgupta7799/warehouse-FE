import { Box, ButtonBase, Typography } from '@mui/material';
import { stateColors } from '../theme';
import type { Location } from '../types';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'];
const ROWS = [1, 2, 3, 4, 5];

type CellState = 'transfer' | 'occupied' | 'free';

export const cellState = (loc: Location): CellState =>
  loc.kind === 'transfer' ? 'transfer' : loc.is_occupied ? 'occupied' : 'free';

const STATE_TEXT: Record<CellState, string> = { transfer: 'Transfer', occupied: 'Occupied', free: 'Free' };

interface Props {
  locations: Location[];
  selected: string | null;
  onSelect: (code: string) => void;
}

export default function WarehouseGrid({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((l) => [l.code, l]));

  return (
    <Box
      role="grid"
      aria-label="Warehouse floor map"
      data-testid="warehouse-grid"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto repeat(5, minmax(0, 1fr))',
        gap: { xs: 0.5, sm: 1 },
        width: '100%',
        maxWidth: 560,
        mx: 'auto',
      }}
    >
      <Box />
      {COLUMNS.map((c) => (
        <Typography sx={{ fontWeight: 700 }} key={c} role="columnheader" align="center" variant="caption" color="text.secondary">
          {c}
        </Typography>
      ))}
      {ROWS.map((r) => (
        <Box key={r} role="row" sx={{ display: 'contents' }}>
          <Typography
            role="rowheader"
            variant="caption"
           
            color="text.secondary"
            sx={{ fontWeight: 700, alignSelf: 'center', pr: 0.5 }}
          >
            {r}
          </Typography>
          {COLUMNS.map((c) => {
            const loc = byCode.get(`${c}${r}`);
            if (!loc) return <Box key={c} />;
            const state = cellState(loc);
            const colors = stateColors[state];
            const isSelected = selected === loc.code;
            const label =
              state === 'occupied'
                ? `${loc.code}, occupied by pallet ${loc.pallet?.pallet_number}`
                : state === 'transfer'
                  ? `${loc.code}, transfer point`
                  : `${loc.code}, free`;
            return (
              <ButtonBase
                key={c}
                role="gridcell"
                aria-label={label}
                aria-selected={isSelected}
                data-testid={`location-${loc.code}`}
                data-state={state}
                onClick={() => onSelect(loc.code)}
                sx={{
                  aspectRatio: '1 / 1',
                  minWidth: 0,
                  flexDirection: 'column',
                  borderRadius: 1.5,
                  border: `2px ${state === 'transfer' ? 'dashed' : 'solid'} ${colors.border}`,
                  bgcolor: colors.bg,
                  color: colors.text,
                  outline: isSelected ? '3px solid #1e3a5f' : 'none',
                  outlineOffset: 2,
                  p: 0.5,
                  overflow: 'hidden',
                  transition: 'transform 0.1s',
                  '&:hover': { transform: 'scale(1.03)' },
                }}
              >
                <Typography sx={{ fontWeight: 800, fontSize: { xs: '0.85rem', sm: '1.1rem' }, lineHeight: 1.1 }}>
                  {loc.code}
                </Typography>
                <Typography sx={{ fontSize: { xs: '0.6rem', sm: '0.75rem' }, fontWeight: 600, textTransform: 'uppercase' }}>
                  {STATE_TEXT[state]}
                </Typography>
                {loc.pallet && (
                  <Typography
                    noWrap
                    sx={{ fontSize: { xs: '0.55rem', sm: '0.7rem' }, maxWidth: '100%', display: { xs: 'none', sm: 'block' } }}
                  >
                    {loc.pallet.pallet_number}
                  </Typography>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}

export function Legend() {
  const items: { state: CellState; text: string }[] = [
    { state: 'free', text: 'Free storage' },
    { state: 'occupied', text: 'Occupied storage' },
    { state: 'transfer', text: 'A1 transfer point (no storage)' },
  ];
  return (
    <Box component="ul" aria-label="Map legend" sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, p: 0, m: 0, listStyle: 'none' }}>
      {items.map(({ state, text }) => (
        <Box component="li" key={state} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            sx={{
              width: 18,
              height: 18,
              borderRadius: 0.5,
              bgcolor: stateColors[state].bg,
              border: `2px ${state === 'transfer' ? 'dashed' : 'solid'} ${stateColors[state].border}`,
            }}
          />
          <Typography variant="body2">{text}</Typography>
        </Box>
      ))}
    </Box>
  );
}
