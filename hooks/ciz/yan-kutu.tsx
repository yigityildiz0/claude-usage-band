import type { ClientModule } from 'claude-code'

// The chip itself, on the drawing thread: figures in, one press out. Under the pointer only its edge warms.
export type ChipProps = {
  gauges: { sign: string; text: string; share: number; fill: string; color: string }[]
  cell: number
  isStacked: boolean
  edge: string
}
type Local = { isOver: boolean }

const Chip: ClientModule<ChipProps, Local> = (p, surface) => {
  const { Box, Text } = surface.elements
  surface.onPointer(e => {
    if (e.type === 'down' && (e.button === undefined || e.button === 'left')) surface.post({ open: true })
    const isOver = e.type !== 'leave'
    if (isOver !== (surface.state?.isOver ?? false)) surface.setState({ isOver })
  })
  return (
    <Box flexDirection={p.isStacked ? 'column' : 'row'} columnGap={2} borderStyle="round" borderColor={surface.state?.isOver ? 'claude' : p.edge} paddingX={1}>
      {p.gauges.map(g => (
        <Box flexDirection="column" width={p.cell}>
          <Box flexDirection="row" justifyContent="space-between">
            <Text color="inactive">{g.sign}</Text>
            <Text bold color={g.color}>{g.text}</Text>
          </Box>
          <Box width={p.cell} height={0.3} backgroundColor="promptBorder">
            <Box width={`${g.share}%`} height={0.3} backgroundColor={g.fill} />
          </Box>
        </Box>
      ))}
    </Box>
  )
}
export default Chip
