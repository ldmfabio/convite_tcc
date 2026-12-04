<script setup>
import { computed, nextTick, onMounted, reactive, ref, watchEffect } from 'vue'
import referenceUrl from '../referencias/convite-tcc.png'
import { WIDTH, HEIGHT, FONT, downloadName, formatDate, formatTime, renderInvitation } from './invitation.js'

const canvas = ref(null)
const ready = ref(false)
const errors = ref({})
const loadError = ref(false)
const downloadError = ref(false)
const downloading = ref(false)
const form = reactive({
  studentRole: 'Acadêmico',
  student: '',
  advisorRole: 'Orientador',
  advisor: '',
  committee: [{ id: 0, name: '' }],
  course: 'Bacharelado em Sistemas de Informação',
  title: '',
  date: '',
  time: '',
  place: '',
})
let nextMemberId = 1
const reference = new Image()

const data = computed(() => ({
  ...form,
  student: form.student.trim(),
  advisor: form.advisor.trim(),
  course: form.course.trim(),
  title: form.title.trim(),
  place: form.place.trim(),
  committee: form.committee.map(({ name }) => name.trim()).filter(Boolean),
}))
const date = computed(() => formatDate(form.date))
const complete = computed(() => {
  const { student, advisor, course, title, time, place } = data.value
  return Boolean(student && advisor && course && title && date.value && formatTime(time) && place)
})
const hasErrors = computed(() => Object.keys(errors.value).length > 0)
const canDownload = computed(() => ready.value && complete.value && !hasErrors.value && !downloading.value)

onMounted(async () => {
  try {
    reference.src = referenceUrl
    const faces = [...document.fonts].filter((face) => face.family.replaceAll('"', '') === FONT)
    await Promise.all([reference.decode(), ...faces.map((face) => face.load())])
    ready.value = true
  } catch {
    loadError.value = true
  }
})

watchEffect(() => {
  if (ready.value && canvas.value) errors.value = renderInvitation(canvas.value, reference, data.value)
})

async function addMember() {
  const id = nextMemberId++
  form.committee.push({ id, name: '' })
  await nextTick()
  document.getElementById(`member-${id}`)?.focus()
}

async function removeMember(index) {
  form.committee.splice(index, 1)
  await nextTick()
  const nearby = form.committee[index] || form.committee[index - 1]
  document.getElementById(nearby ? `member-${nearby.id}` : 'add-member')?.focus()
}

function fieldState(key) {
  return {
    'aria-invalid': errors.value[key] ? 'true' : undefined,
    'aria-describedby': errors.value[key] ? `${key}-error` : undefined,
  }
}

async function download() {
  if (!canDownload.value) return
  downloading.value = true
  downloadError.value = false
  const name = downloadName(data.value.student)
  try {
    const png = await new Promise((resolve) => canvas.value.toBlob(resolve, 'image/png'))
    if (!png) throw new Error('Canvas PNG indisponível')
    const url = URL.createObjectURL(png)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  } catch {
    downloadError.value = true
  } finally {
    downloading.value = false
  }
}
</script>

<template>
  <header class="site-header">
    <div class="shell brand">
      <span class="brand-mark" :style="{ backgroundImage: 'url(' + referenceUrl + ')' }" aria-hidden="true"></span>
      <div>
        <strong>IFC Campus Araquari</strong>
        <span>Bacharelado em Sistemas de Informação</span>
      </div>
    </div>
  </header>

  <main class="shell">
    <div class="page-heading">
      <h1>Gerador de convites de TCC</h1>
      <p>Preencha os dados da defesa e baixe o convite para compartilhar.</p>
    </div>

    <div class="workspace">
      <form class="panel form-panel" @submit.prevent>
        <div class="panel-heading">
          <h2>Dados da defesa</h2>
          <p>Campos com <span class="required">*</span> são obrigatórios.</p>
        </div>

        <fieldset>
          <legend>Participantes</legend>
          <div class="person-fields">
            <div class="field">
              <label for="student">Nome do estudante <span class="required" aria-hidden="true">*</span></label>
              <input id="student" v-model="form.student" v-bind="fieldState('student')" placeholder="Nome completo" required />
              <p v-if="errors.student" id="student-error" class="error">{{ errors.student }}</p>
            </div>
            <div class="field">
              <label for="student-role">Rótulo do estudante</label>
              <select id="student-role" v-model="form.studentRole">
                <option>Acadêmico</option>
                <option>Acadêmica</option>
              </select>
            </div>
          </div>

          <div class="person-fields">
            <div class="field">
              <label for="advisor">Nome da orientação <span class="required" aria-hidden="true">*</span></label>
              <input id="advisor" v-model="form.advisor" v-bind="fieldState('advisor')" placeholder="Ex. Profa. Dra. Ana da Silva" required />
              <p v-if="errors.advisor" id="advisor-error" class="error">{{ errors.advisor }}</p>
            </div>
            <div class="field">
              <label for="advisor-role">Rótulo da orientação</label>
              <select id="advisor-role" v-model="form.advisorRole">
                <option>Orientador</option>
                <option>Orientadora</option>
              </select>
            </div>
          </div>

          <div class="committee" role="group" aria-labelledby="committee-label" :aria-describedby="errors.committee ? 'committee-error' : undefined">
            <div class="field-heading">
              <span id="committee-label">Banca examinadora</span>
              <span class="optional">Opcional</span>
            </div>
            <div v-for="(member, index) in form.committee" :key="member.id" class="member">
              <input
                :id="`member-${member.id}`"
                v-model="member.name"
                :aria-label="`Nome do integrante ${index + 1}`"
                :placeholder="`Nome do integrante ${index + 1}`"
              />
              <button type="button" class="remove" :aria-label="`Remover integrante ${index + 1}`" @click="removeMember(index)">Remover</button>
            </div>
            <p v-if="errors.committee" id="committee-error" class="error">{{ errors.committee }}</p>
            <button id="add-member" type="button" class="add" @click="addMember">
              <span aria-hidden="true">+</span> Adicionar integrante
            </button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Trabalho</legend>
          <div class="field">
            <label for="course">Curso <span class="required" aria-hidden="true">*</span></label>
            <input id="course" v-model="form.course" v-bind="fieldState('course')" required />
            <p v-if="errors.course" id="course-error" class="error">{{ errors.course }}</p>
          </div>
          <div class="field">
            <label for="title">Título do TCC <span class="required" aria-hidden="true">*</span></label>
            <textarea id="title" v-model="form.title" v-bind="fieldState('title')" rows="3" placeholder="Digite o título do trabalho" required></textarea>
            <p v-if="errors.title" id="title-error" class="error">{{ errors.title }}</p>
          </div>
        </fieldset>

        <fieldset>
          <legend>Data, horário e local</legend>
          <div class="schedule-fields">
            <div class="field">
              <label for="date">Data <span class="required" aria-hidden="true">*</span></label>
              <input id="date" v-model="form.date" type="date" :aria-invalid="fieldState('date')['aria-invalid']" :aria-describedby="errors.date ? 'date-error' : date ? 'weekday' : undefined" required />
              <p v-if="errors.date" id="date-error" class="error">{{ errors.date }}</p>
              <output v-else-if="date" id="weekday" for="date">{{ date.weekday }} · {{ date.date }}</output>
            </div>
            <div class="field">
              <label for="time">Horário <span class="required" aria-hidden="true">*</span></label>
              <input id="time" v-model="form.time" type="time" v-bind="fieldState('time')" required />
              <p v-if="errors.time" id="time-error" class="error">{{ errors.time }}</p>
            </div>
          </div>
          <div class="field">
            <label for="place">Sala ou local <span class="required" aria-hidden="true">*</span></label>
            <input id="place" v-model="form.place" v-bind="fieldState('place')" placeholder="Ex. Lab. B4" required />
            <p v-if="errors.place" id="place-error" class="error">{{ errors.place }}</p>
          </div>
        </fieldset>
      </form>

      <section class="panel preview-panel" aria-labelledby="preview-heading">
        <div class="preview-heading">
          <h2 id="preview-heading">Prévia do convite</h2>
          <span>1080 × 1350 px</span>
        </div>
        <div class="preview-stage">
          <canvas ref="canvas" :width="WIDTH" :height="HEIGHT" role="img" aria-label="Prévia da arte do convite com os dados preenchidos no formulário."></canvas>
        </div>
        <div class="preview-actions">
          <p class="preview-status" aria-live="polite">
            <span v-if="loadError" class="error">Não foi possível carregar o modelo. Recarregue a página.</span>
            <span v-else-if="!ready">Carregando o modelo…</span>
            <span v-else-if="hasErrors" class="error">Ajuste os campos indicados no formulário para baixar o convite.</span>
            <span v-else-if="!complete">Preencha os campos obrigatórios para baixar o convite.</span>
            <span v-else-if="downloadError" class="error">Não foi possível gerar o PNG. Tente novamente.</span>
          </p>
          <button type="button" class="download" :disabled="!canDownload" @click="download">
            {{ downloading ? 'Gerando PNG…' : 'Baixar PNG' }}
          </button>
        </div>
      </section>
    </div>
  </main>
</template>
