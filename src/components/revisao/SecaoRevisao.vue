<template>
  <section
    class="secao"
    :class="{ 'secao--recolhida': fechada }"
    :id="numero ? `secao-${numero}` : undefined"
    @focusin="copia = copia || JSON.stringify(dados)"
  >
    <header class="secao__cabecalho" :class="{ 'secao__cabecalho--clicavel': previa }" @click="vendo = previa && !vendo">
      <div class="secao__titulo">
        <span v-if="numero" class="secao__numero">{{ numero }}</span>
        <div>
          <h3>{{ titulo }} <span v-if="pagina" class="secao__pagina">— Pág. {{ pagina }}</span></h3>
          <p v-if="subtitulo">{{ subtitulo }}</p>
        </div>
      </div>
      <span v-if="etiqueta" class="secao__etiqueta">{{ etiqueta }}</span>
      <button v-if="fechada && !previa" type="button" class="secao__abrir" title="Preencher esta seção" @click="aberta = true">
        <Plus :size="18" />
      </button>
      <button v-if="previa && editavel" type="button" class="secao__abrir" title="Editar esta seção" @click.stop="previa = false">
        <Pencil :size="16" />
      </button>
    </header>
    <fieldset v-if="!fechada" class="secao__conteudo" :class="{ 'secao__previa': previa }" :disabled="previa">
      <slot />
    </fieldset>
    <footer v-if="!fechada && !previa && editavel" class="secao__rodape">
      <button type="button" class="botao" :disabled="salvando" @click="cancelando = true">Cancelar</button>
      <button type="button" class="botao botao--primario" :disabled="salvando" @click="gravar">Salvar</button>
    </footer>
    <DialogoConfirmacao
      v-if="cancelando"
      :titulo="`Cancelar ${titulo}?`"
      :texto="`Todas as informações preenchidas na seção ${titulo} serão perdidas.`"
      rotulo-confirmar="Descartar"
      @confirmar="descartar"
      @fechar="cancelando = false"
    />
  </section>
</template>

<script lang="ts">
import { defineComponent, PropType } from 'vue'
import { Pencil, Plus } from '@lucide/vue'
import DialogoConfirmacao from '@/components/DialogoConfirmacao.vue'

export default defineComponent({
  name: 'SecaoRevisao',
  components: { DialogoConfirmacao, Pencil, Plus },
  props: {
    titulo: { type: String, required: true },
    numero: { type: Number, default: 0 },
    subtitulo: { type: String, default: '' },
    pagina: { type: Number, default: 0 },
    etiqueta: { type: String, default: '' },
    recolhida: { type: Boolean, default: false }, // nada lido do documento: só o cabeçalho, até clicar no +
    editavel: { type: Boolean, default: false }, // mostra Salvar/Cancelar
    dados: { type: Array as PropType<object[]>, default: () => [] }, // o que o Cancelar devolve ao estado anterior
    salvar: { type: Function as PropType<() => Promise<boolean>>, default: async () => true }
  },
  data: () => ({ aberta: false, previa: false, vendo: false, salvou: false, salvando: false, cancelando: false, copia: null as string | null }),
  computed: {
    // salva: só o cabeçalho; clicar nele mostra/esconde a prévia
    fechada(): boolean { return (this.recolhida && !this.aberta) || (this.previa && !this.vendo) }
  },
  methods: {
    async gravar() {
      this.salvando = true
      if (await this.salvar()) Object.assign(this, { previa: true, vendo: false, salvou: true, copia: null })
      this.salvando = false
    },
    // Volta cada objeto/lista de "dados" à cópia tirada no primeiro foco depois de abrir, salvar ou cancelar.
    descartar() {
      if (this.copia) {
        const antes = JSON.parse(this.copia) as object[]
        this.dados.forEach((alvo, i) =>
          Array.isArray(alvo) ? alvo.splice(0, alvo.length, ...(antes[i] as unknown[])) : Object.assign(alvo, antes[i]))
      }
      Object.assign(this, { copia: null, aberta: false, vendo: false, previa: this.salvou })
    }
  }
})
</script>

<style scoped>
.secao {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 20px;
  padding: 0 18px 20px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio-grande);
  scroll-margin-top: 72px;
}

.secao__cabecalho {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin: 0 -18px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--cor-borda);
  border-radius: var(--raio-grande) var(--raio-grande) 0 0;
  background: var(--cor-primaria-suave);
}

.secao--recolhida {
  padding-bottom: 0;
}

.secao--recolhida .secao__cabecalho {
  align-items: center;
  border-bottom: 0;
  border-radius: var(--raio-grande);
}

.secao__titulo {
  margin-right: auto;
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.secao__numero {
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--cor-primaria);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

h3 {
  font-size: 17px;
  color: var(--cor-primaria-escura);
}

.secao__pagina {
  font-weight: 500;
  color: var(--cor-texto-suave);
}

p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.secao__etiqueta {
  font-size: 11px;
  color: var(--cor-texto-suave);
  white-space: nowrap;
}
.secao__abrir {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--cor-primaria);
}

.secao__abrir:hover {
  background: var(--cor-borda);
}
.secao__cabecalho--clicavel {
  cursor: pointer;
}

.secao__conteudo {
  display: contents;
}

.secao__previa :deep(button) {
  display: none;
}

.secao__previa :deep(:is(input, select, textarea)) {
  appearance: none;
  border-color: transparent;
  background: transparent;
  color: var(--cor-texto);
  opacity: 1;
}

.secao__rodape {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--cor-borda);
}
</style>
