export const WIDTH = 1080
export const HEIGHT = 1350
export const FONT = 'Roboto Variable'

const weekdays = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })
const graphemes = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' })
  : null
const ink = '#151515'
const green = '#27832c'
const muted = '#516354'

export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match || match[1] === '0000') return null
  const [, year, month, day] = match
  const date = new Date(`${value}T00:00:00Z`)
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) return null
  const weekday = weekdays.format(date)
  return { weekday: weekday[0].toUpperCase() + weekday.slice(1), date: `${day}/${month}/${year}` }
}

export function formatTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value.replace(':', 'h') : ''
}

export function downloadName(student) {
  const slug = student.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  const shortSlug = Array.from(slug).slice(0, 120).join('').replace(/-+$/, '')
  return `convite-tcc${shortSlug ? `-${shortSlug}` : ''}.png`
}

function font(ctx, size, weight) {
  ctx.font = `${weight} ${size}px "${FONT}", sans-serif`
}

function wrap(ctx, value, width, limit) {
  const lines = []
  for (const paragraph of value.split('\n')) {
    let line = ''
    for (const word of paragraph.trim().split(/\s+/u)) {
      const candidate = line ? `${line} ${word}` : word
      if (ctx.measureText(candidate).width <= width) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      if (lines.length >= limit) return null
      line = ''
      if (ctx.measureText(word).width <= width) {
        line = word
        continue
      }
      for (const part of graphemes?.segment(word) ?? word) {
        const segment = part.segment ?? part
        if (ctx.measureText(segment).width > width) return null
        if (ctx.measureText(line + segment).width > width) {
          lines.push(line)
          if (lines.length >= limit) return null
          line = ''
        }
        line += segment
      }
    }
    lines.push(line)
    if (lines.length > limit) return null
  }
  return lines
}

function fit(ctx, values, { width, height, max, min, weight = 700, limit = Infinity }) {
  if (height <= 0) return null
  for (let size = max; size >= min; size--) {
    font(ctx, size, weight)
    const leading = Math.ceil(size * 1.18)
    const capacity = Math.min(limit, Math.floor(height / leading))
    if (values.length > capacity) continue
    const lines = []
    let fits = true
    for (const value of values) {
      const wrapped = wrap(ctx, value, width - 4, capacity - lines.length)
      if (!wrapped) {
        fits = false
        break
      }
      lines.push(...wrapped)
    }
    if (fits) return { lines, size, leading, weight, height: lines.length * leading }
  }
  return null
}

function drawText(ctx, layout, x, y, color) {
  font(ctx, layout.size, layout.weight)
  ctx.fillStyle = color
  layout.lines.forEach((line, index) => ctx.fillText(line, x, y + (index + 0.5) * layout.leading))
}

function fill(ctx, color, x, y, width, height) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, width, height)
}

function drawSubtitle(ctx, reference, course, errors) {
  const prefix = 'Defesa pública '
  const options = { width: 880, height: 60, max: 28, min: 21, weight: 400, limit: 2 }
  // Stretch a clean strip of the original background over the sample subtitle.
  ctx.drawImage(reference, 100, 516, options.width, 1, 100, 476, options.width, options.height)

  if (!course) errors.course = 'Informe o curso.'
  let layout = fit(ctx, [`${prefix}• ${course || 'Curso'}`], options)
  if (!layout) {
    errors.course = 'O nome do curso excede o espaço do convite. Reduza o texto.'
    layout = fit(ctx, [`${prefix}• Ajuste o curso`], options)
  }

  const centerY = layout.lines.length === 1 ? 497 : 506
  const top = centerY - layout.height / 2
  ctx.save()
  ctx.textAlign = 'center'
  drawText(ctx, layout, WIDTH / 2, top, errors.course ? muted : ink)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#bf1020'
  const left = (WIDTH - ctx.measureText(layout.lines[0]).width) / 2
  ctx.fillText('•', left + ctx.measureText(prefix).width, top + layout.leading / 2)
  ctx.restore()
}

function participants(ctx, reference, data, errors) {
  const options = { width: 690, height: 66, max: 30, min: 22, limit: 2 }
  const rows = [
    { key: 'student', label: data.studentRole, value: data.student, placeholder: 'Nome do estudante', iconY: 570 },
    { key: 'advisor', label: data.advisorRole, value: data.advisor, placeholder: 'Nome da orientação', iconY: 655 },
  ]
  for (const row of rows) {
    row.layout = fit(ctx, [row.value || row.placeholder], options)
    if (!row.layout) {
      errors[row.key] = 'O nome excede o espaço do convite. Abrevie o texto.'
      row.layout = fit(ctx, ['Abrevie o nome'], options)
    }
  }

  const rowPadding = 36
  const rowHeight = (layout) => Math.max(75, layout.height + rowPadding)
  const available = 296
  if (data.committee.length) {
    const height = available - rows.reduce((sum, row) => sum + rowHeight(row.layout), 0) - rowPadding
    let layout = fit(ctx, data.committee, { width: options.width, height, max: 28, min: 22 })
    if (!layout) {
      // Try smaller names above the committee before requiring a correction.
      const compact = rows.map((row) => fit(ctx, [errors[row.key] ? 'Abrevie o nome' : row.value || row.placeholder], { ...options, max: 22 }))
      const expanded = available - compact.reduce((sum, entry) => sum + rowHeight(entry), 0) - rowPadding
      layout = fit(ctx, data.committee, { width: options.width, height: expanded, max: 28, min: 22 })
      if (layout) rows.forEach((row, index) => { row.layout = compact[index] })
    }
    if (!layout) {
      errors.committee = 'A banca excede o espaço do convite. Abrevie os nomes ou remova integrantes.'
      layout = fit(ctx, ['Ajuste os nomes da banca'], options)
    }
    rows.push({ key: 'committee', label: 'Banca examinadora', value: true, layout, iconY: 758 })
  }

  const extra = (available - rows.reduce((sum, row) => sum + rowHeight(row.layout), 0)) / rows.length
  let top = 558
  rows.forEach((row, index) => {
    const height = rowHeight(row.layout) + extra
    const middle = top + height / 2
    ctx.drawImage(reference, 151, row.iconY, 68, 68, 151, Math.round(middle - 34), 68, 68)
    const labelY = middle - (row.layout.height + 24) / 2 + 11
    ctx.fillStyle = green
    font(ctx, 20, 500)
    ctx.letterSpacing = '1.5px'
    ctx.fillText(row.label.toLocaleUpperCase('pt-BR'), 246, labelY)
    ctx.letterSpacing = '0px'
    drawText(ctx, row.layout, 246, labelY + 13, row.value && !errors[row.key] ? ink : muted)
    top += height
    if (index < rows.length - 1) fill(ctx, '#dce4dc', 152, Math.round(top), 797, 1.5)
  })
}

function cardText(ctx, value, label, key, block, errors) {
  const layout = fit(ctx, [value || label], block)
  if (layout) {
    drawText(ctx, layout, block.x, block.y - layout.height / 2, value ? block.color || ink : muted)
    return
  }
  errors[key] = `${label} excede o espaço do convite. Reduza o texto.`
  const warning = fit(ctx, ['Ajuste o texto'], block)
  drawText(ctx, warning, block.x, block.y - warning.height / 2, muted)
}

export function renderInvitation(canvas, reference, data) {
  const ctx = canvas.getContext('2d')
  const errors = {}
  ctx.textBaseline = 'middle'
  ctx.drawImage(reference, 0, 0, WIDTH, HEIGHT)

  // Restore the backgrounds behind the sample text before composing any field.
  fill(ctx, '#fff', 150, 560, 801, 281)
  ctx.drawImage(reference, 305, 921, 650, 1, 305, 930, 650, 86)
  fill(ctx, '#fff', 230, 1100, 190, 80)
  fill(ctx, '#fff', 580, 1100, 119, 80)
  fill(ctx, '#fff', 860, 1100, 134, 80)

  drawSubtitle(ctx, reference, data.course, errors)
  participants(ctx, reference, data, errors)
  cardText(ctx, data.title, 'Título do TCC', 'title', {
    x: 315, y: 969, width: 653, height: 130, max: 32, min: 23, color: '#194821',
  }, errors)

  const date = formatDate(data.date)
  if (data.date && !date) errors.date = 'Informe uma data válida com quatro dígitos no ano.'
  if (data.time && !formatTime(data.time)) errors.time = 'Informe um horário válido.'
  if (date) {
    font(ctx, 25, 500)
    ctx.fillStyle = ink
    ctx.fillText(date.weekday, 239, 1122)
    font(ctx, 30, 700)
    ctx.fillText(date.date, 239, 1156)
  } else {
    cardText(ctx, '', 'Data da defesa', 'date', { x: 239, y: 1140, width: 180, height: 72, max: 26, min: 22 }, errors)
  }
  cardText(ctx, formatTime(data.time), 'Horário', 'time', { x: 594, y: 1140, width: 106, height: 82, max: 30, min: 24 }, errors)
  cardText(ctx, data.place, 'Local', 'place', { x: 874, y: 1140, width: 121, height: 82, max: 30, min: 20 }, errors)
  return errors
}
