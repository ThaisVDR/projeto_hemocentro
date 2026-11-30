<template>
  <section class="revisao" :class="{ 'revisao--erros': mostrarErros }">
    <p class="revisao__trilha">
      <router-link :to="{ name: 'fila' }">Fila de revisão</router-link> /
      {{ arquivo ? arquivo.nome : "Nova ficha" }}
    </p>
    <PageHeader :titulo="titulo" :subtitulo="subtitulo">
      <span class="selo" :class="statusFicha.classe">{{
        statusFicha.rotulo
      }}</span>
      <router-link :to="{ name: 'fila' }" class="botao">
        <ArrowLeft :size="16" /> Voltar à fila
      </router-link>
    </PageHeader>

    <div class="cartao progresso">
      <ClipboardCheck :size="18" class="progresso__icone" />
      <strong>{{
        finalizada ? statusFicha.rotulo : "Conferência documental em andamento"
      }}</strong>
      <div class="progresso__barra">
        <span :style="{ width: `${percentual}%` }" />
      </div>
      <span class="progresso__numeros"
        >{{ conferencia.resolvidos }} de {{ conferencia.total }} itens
        conferidos</span
      >
      <span v-if="conferencia.incertos.length" class="selo selo--alerta">
        {{ conferencia.incertos.map((i) => i.rotulo).join(" e ") }} a confirmar
      </span>
      <span class="progresso__dica">Todos os campos podem ser editados.</span>
      <button
        type="button"
        class="botao progresso__pdf"
        :title="pdfOculto ? 'Mostrar o documento original' : 'Esconder o documento e usar a tela inteira'"
        @click="pdfOculto = !pdfOculto"
      >
        <component :is="pdfOculto ? 'PanelLeftOpen' : 'PanelLeftClose'" :size="14" />
        {{ pdfOculto ? "Mostrar PDF" : "Esconder PDF" }}
      </button>
      <LegendaEstados class="progresso__legenda" />
      
    </div>

    <p v-if="carregando" class="mensagem mensagem--info">Carregando ficha…</p>
    <p v-if="mensagem" class="mensagem" :class="`mensagem--${mensagem.tipo}`">
      {{ mensagem.texto }}
    </p>

    <div
      v-if="pendenciaVisivel && pendencia"
      class="mensagem mensagem--alerta pendencia"
    >
      <Flag :size="16" />
      <div>
        <strong>
          Pendência sinalizada
          <template v-if="pendencia.sinalizadoPor"
            >por {{ pendencia.sinalizadoPor.nome }}</template
          >
          em {{ formatarDataHora(pendencia.sinalizadoEm) }}
        </strong>
        <p>{{ pendencia.motivo || "Sem motivo registrado." }}</p>
      </div>
    </div>

    <div v-if="!carregando && fichaId && !finalizada" class="cartao revisor">
      <template
        v-if="
          ficha.status === 'AGUARDANDO_REVISAO' ||
          ficha.status === 'COM_PENDENCIA'
        "
      >
        <span>Ninguém está revisando esta ficha.</span>
        <button
          type="button"
          class="botao botao--primario"
          :disabled="salvando"
          @click="comecarRevisao"
        >
          <UserCheck :size="14" /> Iniciar revisão
        </button>
      </template>
      <span v-else-if="revisaoEhMinha">Você está revisando esta ficha.</span>
      <template v-else-if="revisor">
        <span
          ><strong>{{ revisor.nome }}</strong> está revisando esta ficha.</span
        >
        <button
          type="button"
          class="botao"
          :disabled="salvando"
          @click="tomarRevisao"
        >
          <Users :size="14" /> Assumir revisão
        </button>
      </template>
    </div>

    <div class="revisao__colunas" :class="{ 'revisao__colunas--sem-pdf': pdfOculto }">
      <div v-show="!pdfOculto" class="revisao__documento">
        <DocumentoOriginal
          :arquivo="arquivo"
          :pagina="pagina"
          @selecionar="selecionarArquivo"
          @mudar-pagina="pagina = $event"
        />
      </div>

      <div class="cartao dados">
        <header class="dados__cabecalho">
          <div>
            <h2>Dados da ficha</h2>
            <p>Preencha ou confira cada campo conforme o documento original</p>
          </div>
          <ClipboardList :size="18" class="dados__ia" />
        </header>

        <div class="alerta">
          <AlertTriangle :size="16" />
          <span>
            Transcreva exatamente o que está no original e não complete por
            suposição. Use
            <Minus :size="12" /> para registrar campos em branco no papel.
            Resultados laboratoriais (DiaCell, DiaPanel, fenotipagem) devem ser
            transcritos literalmente: nt, NR e vazio não são negativo.
          </span>
        </div>

        <nav class="indice" aria-label="Seções da ficha">
          <button
            v-for="item in indiceSecoes"
            :key="item.numero"
            type="button"
            class="indice__item"
            @click="irParaSecao(item.numero)"
          >
            <span>{{ item.numero }}</span> {{ item.titulo }}
          </button>
        </nav>

        <SecaoRevisao
          :numero="1"
          titulo="Identificação do receptor"
          etiqueta="Págs. 1 e 4"
          :editavel="revisaoEhMinha && !finalizada"
          :salvar="salvarRascunho"
          :dados="[ficha.identificacao]"
          :pendencias="() => pendenciasIdentificacao(ficha.identificacao)"
          :vazio="() => [fichaVazia().identificacao]"
          @editando="marcarSecao(1, 'Identificação do receptor', $event)"
        >
          <div class="grade">
            <div class="grade__inteira nome-paciente">
              <CampoRevisao
                :class="{ 'campo--erro': !ficha.identificacao.nome.valor }"
                :campo="ficha.identificacao.nome"
                v-bind="eventos(ficha.identificacao.nome)"
              />
              <button
                v-if="fichaId && !finalizada"
                type="button"
                class="botao"
                :disabled="!revisaoEhMinha"
                title="Ligar a ficha a um paciente já cadastrado"
                @click="pesquisandoPaciente = true"
              >
                <Search :size="14" /> Pesquisar paciente
              </button>
            </div>
            <CampoRevisao
              :campo="ficha.identificacao.racaCor"
              :opcoes="opcoesRacaCor"
              v-bind="eventos(ficha.identificacao.racaCor)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.aboRh"
              :opcoes="opcoesAboRh"
              v-bind="eventos(ficha.identificacao.aboRh)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.dataNascimento"
              tipo="date"
              v-bind="eventos(ficha.identificacao.dataNascimento)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.sexo"
              :opcoes="opcoesSexo"
              v-bind="eventos(ficha.identificacao.sexo)"
            />
            <CampoRevisao
              class="grade__inteira"
              :campo="ficha.identificacao.nomeMae"
              v-bind="eventos(ficha.identificacao.nomeMae)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.prontuario"
              v-bind="eventos(ficha.identificacao.prontuario)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.cartaoSus"
              v-bind="eventos(ficha.identificacao.cartaoSus)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.municipio"
              tipo="cidade"
              v-bind="eventos(ficha.identificacao.municipio)"
            />
            <CampoRevisao
              :campo="ficha.identificacao.diagnostico"
              v-bind="eventos(ficha.identificacao.diagnostico)"
            />
          </div>

          <div v-if="vinculo && !finalizada" class="vinculo">
            <div class="vinculo__topo">
              <Link2 :size="18" />
              <div>
                <small>Ficha vinculada ao prontuário de</small>
                <strong>{{ vinculo.paciente.nome }}</strong>
                · nasc.
                {{ formatarData(vinculo.paciente.dataNascimento) || "—" }}
              </div>
              <button
                type="button"
                class="botao"
                :disabled="!revisaoEhMinha"
                @click="pesquisandoPaciente = true"
              >
                <Search :size="14" /> Trocar paciente
              </button>
              <button
                type="button"
                class="botao botao--leve"
                :disabled="!revisaoEhMinha"
                @click="desvincular()"
              >
                Desvincular
              </button>
            </div>
            <p v-if="divergenciaCritica" class="vinculo__alerta">
              <AlertTriangle :size="16" />
              <span
                ><b
                  >{{ divergenciaCritica }} das informações que estão
                  cadastradas no sistema.</b
                >
                Pode não ser o mesmo paciente. Confira o original, caso seja a
                mesma pessoa selecione abaixo qual informação quer salvar no
                banco, se for outra pessoa, desvincule.</span
              >
            </p>
            <table
              v-if="divergencias.length"
              class="vinculo__tabela"
              :class="{ 'semelhante--erro': mostrarErros && pendentes }"
            >
              <thead>
                <tr>
                  <th>Campo</th>
                  <th>Informação atual</th>
                  <th>Leitura IA</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in divergencias" :key="d.campo">
                  <td>{{ ficha.identificacao[d.campo].rotulo }}</td>
                  <td v-for="lado in lados" :key="lado">
                    <label class="vinculo__opcao">
                      <input
                        type="radio"
                        :name="`divergencia-${d.campo}`"
                        :checked="escolhas[d.campo] === lado"
                        :disabled="!revisaoEhMinha"
                        @change="escolherValor(d, lado)"
                      />
                      <select
                        v-if="opcoesDivergencia[d.campo]"
                        :value="d[lado]"
                        :disabled="!revisaoEhMinha"
                        @change="editarDivergencia(d, lado, $event)"
                      >
                        <option
                          v-for="o in opcoesDivergencia[d.campo]"
                          :key="o.valor"
                          :value="o.valor"
                        >
                          {{ o.rotulo }}
                        </option>
                      </select>
                      <CampoData
                        v-else-if="d.campo === 'dataNascimento'"
                        :model-value="d[lado]"
                        :disabled="!revisaoEhMinha"
                        @update:model-value="editarDivergencia(d, lado, $event)"
                      />
                      <CampoCidade
                        v-else-if="d.campo === 'municipio'"
                        :model-value="d[lado]"
                        :inert="!revisaoEhMinha || undefined"
                        @update:model-value="editarDivergencia(d, lado, $event)"
                      />
                      <input
                        v-else
                        :value="d[lado]"
                        :disabled="!revisaoEhMinha"
                        @change="editarDivergencia(d, lado, $event)"
                      />
                    </label>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="3" class="vinculo__rodape">
                    <span
                      >{{ divergencias.length - pendentes }} de
                      {{ divergencias.length }} divergências resolvidas</span
                    >
                    <button
                      type="button"
                      class="botao"
                      :disabled="!revisaoEhMinha"
                      @click="escolherTodos('banco')"
                    >
                      Manter cadastro em tudo
                    </button>
                    <button
                      type="button"
                      class="botao"
                      :disabled="!revisaoEhMinha"
                      @click="escolherTodos('ficha')"
                    >
                      Usar ficha em tudo
                    </button>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div
            v-if="semelhantes.length && !finalizada && !vinculo"
            class="semelhante"
            :class="{ 'semelhante--erro': mostrarErros && falta }"
          >
            <Users :size="18" />
            <div>
              <strong>Possível paciente já cadastrado</strong>
              <small
                >Confira com o original. Se for a mesma pessoa, a ficha entra no
                prontuário dela.</small
              >

              <label
                v-for="paciente in semelhantes"
                :key="paciente.id"
                class="semelhante__opcao"
              >
                <input
                  v-model="pacienteEscolhido"
                  type="radio"
                  name="paciente"
                  :value="paciente.id"
                  :disabled="!revisaoEhMinha"
                />
                <span>
                  <b>{{ paciente.nome }}</b> • nasc.
                  {{ formatarData(paciente.dataNascimento) || "—" }} • mãe:
                  {{ paciente.nomeMae || "—" }} • prontuário
                  {{ paciente.prontuario ?? "—" }} •
                  {{ paciente.fichasValidadas }} ficha(s)
                  <small
                    >Coincide:
                    {{
                      paciente.coincide
                        .map((c) => rotulosCoincide[c])
                        .join(", ")
                    }}</small
                  >
                </span>
                <router-link
                  :to="{
                    name: 'prontuarios',
                    params: { pacienteId: paciente.id },
                  }"
                  target="_blank"
                >
                  Ver prontuário
                </router-link>
              </label>

              <label class="semelhante__opcao">
                <input
                  v-model="pacienteEscolhido"
                  type="radio"
                  name="paciente"
                  :value="null"
                  :disabled="!revisaoEhMinha"
                />
                <span><b>É outra pessoa</b>: cadastrar um paciente novo</span>
              </label>
            </div>
          </div>
        </SecaoRevisao>

        <SecaoRevisao
          :numero="2"
          titulo="Ficha transfusional"
          :pagina="1"
          subtitulo="Uma linha por envio de hemocomponente. NR = não realizado, não significa negativo."
          etiqueta="Registro transfusional"
          :recolhida="semLeitura([ficha.transfusoesConferencia])"
          :editavel="revisaoEhMinha && !finalizada"
          :salvar="salvarRascunho"
          :dados="[ficha.transfusoes, ficha.transfusoesConferencia]"
          :pendencias="pendenciasDaTabela"
          :vazio="() => { const v = fichaVazia(); return [v.transfusoes, v.transfusoesConferencia] }"
          @editando="marcarSecao(2, 'Ficha transfusional', $event)"
        >
          <div class="tabela-rolavel" @focusin="pagina = 1">
            <table class="tabela">
              <thead>
                <tr>
                  <th>Data do envio</th>
                  <th>Hemocomp.</th>
                  <th>Nº da doação</th>
                  <th>GR.S/RhD</th>
                  <th>Vol (ml)</th>
                  <th>PAI</th>
                  <th>Prova cruzada</th>
                  <th>Destino</th>
                  <th>Instituição</th>
                  <th>Responsável</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <template
                  v-for="(x, n) in linhasTransfusao"
                  :key="x.t ? x.t.id : `nova-${ficha.transfusoes.indexOf(x.linha)}`"
                >
                <tr v-if="x.t && n === 0" class="grupo">
                  <td colspan="11">Já no prontuário: {{ vinculo?.transfusoes.length }} transfusão(ões)</td>
                </tr>
                <tr v-if="!x.t && vinculo && (n === 0 || linhasTransfusao[n - 1].t)" class="grupo">
                  <td colspan="11">Novas transfusões desta ficha</td>
                </tr>
                <tr v-if="!x.t && vinculo && (n === 0 || linhasTransfusao[n - 1].t)">
                  <th v-for="coluna in colunasTransfusao" :key="coluna">{{ coluna }}</th>
                  <th />
                </tr>
                <tr v-if="!x.aberta">
                  <td>{{ formatarData(x.t.dataEnvio) }}</td>
                  <td>{{ x.t.tipoHemocomponente }}</td>
                  <td>{{ x.t.numeroDoacao }}</td>
                  <td>{{ traduzirAboRh(x.t.grsRhd) }}</td>
                  <td>{{ x.t.volMl }}</td>
                  <td>{{ traduzirResultadoTeste(x.t.testesPai) }}</td>
                  <td>{{ traduzirResultadoTeste(x.t.provaCruzada) }}</td>
                  <td>{{ x.t.destino || "—" }}</td>
                  <td>{{ x.t.instituicaoDestino || "—" }}</td>
                  <td>{{ x.t.responsavelLiberacao || "—" }}</td>
                  <td>
                    <button type="button" class="botao botao--leve" @click="editarTransfusao(x.t)">
                      <Pencil :size="14" /> Editar
                    </button>
                  </td>
                </tr>
                <tr v-else>
                  <td>
                    <CampoData
                      :model-value="x.linha.dataEnvio ?? undefined"
                      @update:model-value="
                        (valor) => {
                          x.linha.dataEnvio = valor ?? null;
                          marcarEditado(ficha.transfusoesConferencia);
                        }
                      "
                    />
                  </td>
                  <td>
                    <input
                      v-model="x.linha.tipoHemocomponente"
                      class="curto"
                      list="hemocomponentes"
                      @input="marcarEditado(ficha.transfusoesConferencia)"
                    />
                  </td>
                  <td>
                    <input
                      v-model="x.linha.numeroDoacao"
                      @input="marcarEditado(ficha.transfusoesConferencia)"
                    />
                    <small v-if="x.t" class="ja-no-banco">
                      No prontuário<template v-if="x.difere.length">, difere em {{ x.difere.join(", ") }}</template>.
                      Ao aprovar, o prontuário fica com esta linha.
                    </small>
                  </td>
                  <td>
                    <select
                      v-model="x.linha.grsRhd"
                      :aria-invalid="foraDaLista(x.linha.grsRhd, gruposRh)"
                      @change="marcarEditado(ficha.transfusoesConferencia)"
                    >
                      <option :value="null">—</option>
                      <option
                        v-if="foraDaLista(x.linha.grsRhd, gruposRh)"
                        :value="x.linha.grsRhd"
                        hidden
                      >
                        {{ x.linha.grsRhd }}
                      </option>
                      <option
                        v-for="grupo in gruposRh"
                        :key="grupo"
                        :value="grupo"
                      >
                        {{ grupo }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <input
                      v-model="x.linha.volMl"
                      class="curto"
                      inputmode="numeric"
                      @input="marcarEditado(ficha.transfusoesConferencia)"
                    />
                  </td>
                  <td>
                    <select
                      v-model="x.linha.testesPai"
                      @change="marcarEditado(ficha.transfusoesConferencia)"
                    >
                      <option :value="null">—</option>
                      <option
                        v-for="opcao in opcoesTeste"
                        :key="opcao.valor"
                        :value="opcao.valor"
                      >
                        {{ opcao.rotulo }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <select
                      v-model="x.linha.provaCruzada"
                      @change="marcarEditado(ficha.transfusoesConferencia)"
                    >
                      <option :value="null">—</option>
                      <option
                        v-for="opcao in opcoesProvaCruzada"
                        :key="opcao.valor"
                        :value="opcao.valor"
                      >
                        {{ opcao.rotulo }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <CampoCidade
                      v-model="x.linha.destino"
                      @update:model-value="
                        marcarEditado(ficha.transfusoesConferencia)
                      "
                    />
                  </td>
                  <td>
                    <select
                      v-model="x.linha.instituicaoDestino"
                      :aria-invalid="
                        foraDaLista(x.linha.instituicaoDestino, instituicoes)
                      "
                      @change="escolherInstituicao(x.linha)"
                    >
                      <option :value="null">—</option>
                      <option
                        v-if="foraDaLista(x.linha.instituicaoDestino, instituicoes)"
                        :value="x.linha.instituicaoDestino"
                        hidden
                      >
                        {{ x.linha.instituicaoDestino }}
                      </option>
                      <option
                        v-for="nome in instituicoes"
                        :key="nome"
                        :value="nome"
                      >
                        {{ nome }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <CampoColaborador
                      v-model="x.linha.responsavelLiberacao"
                      :disabled="!!x.t"
                      @update:model-value="
                        marcarEditado(ficha.transfusoesConferencia)
                      "
                    />
                  </td>
                  <td>
                    <button
                      v-if="x.t"
                      type="button"
                      class="botao botao--leve"
                      title="Voltar aos valores do prontuário"
                      @click="manterTransfusao(x.t, x.linha)"
                    >
                      Cancelar
                    </button>
                    <button
                      v-else
                      type="button"
                      class="icone-botao"
                      title="Remover linha"
                      @click="removerTransfusao(ficha.transfusoes.indexOf(x.linha))"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </td>
                </tr>
                </template>
              </tbody>
            </table>
            <datalist id="hemocomponentes">
              <option
                v-for="tipo in hemocomponentes"
                :key="tipo"
                :value="tipo"
              />
            </datalist>
          </div>
          <button
            type="button"
            class="botao botao--leve"
            @click="adicionarTransfusao"
          >
            <Plus :size="14" /> Adicionar envio
          </button>
          <ConferenciaTabela
            :conferencia="ficha.transfusoesConferencia"
            @confirmar="confirmar(ficha.transfusoesConferencia)"
            @desfazer="desfazerConferencia(ficha.transfusoesConferencia)"
          />
        </SecaoRevisao>

        <SecaoRevisao
          v-for="(pesquisa, i) in ficha.pesquisas"
          :key="i"
          :numero="i + 3"
          :titulo="
            pesquisa.documento === 'ID-DiaPanel'
              ? 'Identificação de anticorpos'
              : 'Pesquisa de anticorpos irregulares'
          "
          :pagina="pesquisa.pagina"
          :subtitulo="`${pesquisa.documento} • matriz de antígenos do reagente vinculada ao lote do kit, não precisa ser transcrita`"
          etiqueta="Bio-Rad"
          :recolhida="!novos.has(pesquisa) && semLeitura([...doGrupo(pesquisa), pesquisa.reacoesConferencia])"
          :editavel="revisaoEhMinha && !finalizada"
          :salvar="salvarRascunho"
          :dados="[pesquisa]"
          :pendencias="() => pendenciasBioRad(pesquisa)"
          :vazio="() => [fichaVazia().pesquisas.find((p) => p.documento === pesquisa.documento) ?? {}]"
          @editando="marcarSecao(i + 3, pesquisa.documento, $event)"
        >
          <details
            v-if="kitsNoBanco(pesquisa.documento).length && ficha.pesquisas.findIndex((p) => p.documento === pesquisa.documento) === i"
            class="no-banco"
          >
            <summary>
              Já no prontuário: {{ kitsNoBanco(pesquisa.documento).length }}
              {{ pesquisa.documento }}. Com a mesma data, o que você preencher abaixo
              completa ou corrige esse registro ao aprovar.
            </summary>
            <SecaoKits
              :tipo="
                pesquisa.documento === 'ID-DiaPanel' ? 'DIAPANEL' : 'DIACELL'
              "
              :kits="kitsNoBanco(pesquisa.documento)"
            />
          </details>
          <div class="grade">
            <CampoRevisao
              :campo="pesquisa.data"
              tipo="date"
              v-bind="eventos(pesquisa.data)"
            />
            <CampoRevisao
              :campo="pesquisa.loteKit"
              v-bind="eventos(pesquisa.loteKit)"
            />
            <CampoRevisao
              :campo="pesquisa.gs"
              :opcoes="opcoesGrupo"
              v-bind="eventos(pesquisa.gs)"
            />
            <CampoRevisao
              :campo="pesquisa.rh"
              :opcoes="opcoesPositivoNegativo"
              v-bind="eventos(pesquisa.rh)"
            />
            <CampoRevisao
              :campo="pesquisa.tad"
              :opcoes="opcoesTeste"
              v-bind="eventos(pesquisa.tad)"
            />
            <CampoRevisao
              :campo="pesquisa.pai"
              :opcoes="opcoesTeste"
              v-bind="eventos(pesquisa.pai)"
            />
            <CampoRevisao
              :campo="pesquisa.interpretacao"
              v-bind="eventos(pesquisa.interpretacao)"
            />
            <CampoRevisao
              v-if="pesquisa.documento === 'ID-DiaPanel'"
              :campo="pesquisa.tecnica"
              v-bind="eventos(pesquisa.tecnica)"
            />
            <CampoRevisao
              v-else
              :campo="pesquisa.observacao"
              v-bind="eventos(pesquisa.observacao)"
            />
          </div>
          <div class="tabela-rolavel" @focusin="pagina = pesquisa.pagina">
            <table class="tabela tabela--compacta">
              <thead>
                <tr>
                  <th>Célula / controle</th>
                  <th>LISS/Coombs</th>
                  <th>Enzima</th>
                  <th>4 °C</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="reacao in pesquisa.reacoes" :key="reacao.celula">
                  <th>{{ reacao.celula }}</th>
                  <td v-for="coluna in colunasReacao" :key="coluna">
                    <select
                      v-model="reacao[coluna]"
                      @change="marcarEditado(pesquisa.reacoesConferencia)"
                    >
                      <option :value="null">—</option>
                      <option
                        v-for="opcao in reacoes"
                        :key="opcao"
                        :value="opcao"
                      >
                        {{ opcao }}
                      </option>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ConferenciaTabela
            :conferencia="pesquisa.reacoesConferencia"
            @confirmar="confirmar(pesquisa.reacoesConferencia)"
            @desfazer="desfazerConferencia(pesquisa.reacoesConferencia)"
          />
        </SecaoRevisao>

        <SecaoRevisao
          v-for="(ih, j) in ficha.imunohematologias"
          :key="`ih${j}`"
          :numero="ficha.pesquisas.length + 3 + j"
          titulo="Pesquisa imuno-hematológica"
          :pagina="4"
          subtitulo="Grupo, fator Rh, anticorpos irregulares, TAD e fenotipagem eritrocitária"
          etiqueta="Resultados laboratoriais"
          :recolhida="!novos.has(ih) && semLeitura(doGrupo(ih))"
          :editavel="revisaoEhMinha && !finalizada"
          :salvar="salvarRascunho"
          :dados="[ih]"
          :pendencias="() => pendenciasImunohematologia(ih)"
          :vazio="() => [fichaVazia().imunohematologias[0]]"
          @editando="marcarSecao(ficha.pesquisas.length + 3 + j, 'Pesquisa imuno-hematológica', $event)"
        >
          <details
            v-if="j === 0 && vinculo && vinculo.pesquisasImunoHematologicas.length"
            class="no-banco"
          >
            <summary>
              Já no prontuário:
              {{ vinculo.pesquisasImunoHematologicas.length }} pesquisa(s). Com a
              mesma data, o que você preencher abaixo completa ou corrige essa
              pesquisa ao aprovar.
            </summary>
            <SecaoPesquisas :pesquisas="vinculo.pesquisasImunoHematologicas" />
          </details>
          <div class="grade">
            <CampoRevisao
              :campo="ih.grupoSanguineo"
              :opcoes="opcoesGrupo"
              v-bind="eventos(ih.grupoSanguineo)"
            />
            <CampoRevisao
              :campo="ih.fatorRh"
              :opcoes="opcoesPositivoNegativo"
              v-bind="eventos(ih.fatorRh)"
            />
            <CampoRevisao :campo="ih.dFraco" v-bind="eventos(ih.dFraco)" />
            <CampoRevisao
              :campo="ih.pai"
              :opcoes="opcoesTeste"
              v-bind="eventos(ih.pai)"
            />
            <CampoRevisao
              :campo="ih.autocontrole"
              :opcoes="opcoesTeste"
              v-bind="eventos(ih.autocontrole)"
            />
            <CampoRevisao
              :campo="ih.tad"
              :opcoes="opcoesTeste"
              v-bind="eventos(ih.tad)"
            />
            <CampoRevisao
              class="grade__inteira"
              :campo="ih.dcScreening"
              :opcoes="opcoesTeste"
              v-bind="eventos(ih.dcScreening)"
            />
            <CampoRevisao
              class="grade__inteira"
              :campo="ih.observacao"
              v-bind="eventos(ih.observacao)"
            />
          </div>

          <h4 class="subtitulo">Fenotipagem eritrocitária</h4>
          <div class="fenotipo" @focusin="pagina = 4">
            <label
              v-for="antigeno in antigenos"
              :key="antigeno"
              class="fenotipo__celula"
            >
              <span>{{ antigeno }}</span>
              <select
                :value="ih.fenotipo[antigeno] ?? ''"
                @change="alterarFenotipo(ih, antigeno, $event)"
              >
                <option value="">—</option>
                <option v-for="opcao in reacoes" :key="opcao" :value="opcao">
                  {{ opcao }}
                </option>
              </select>
            </label>
          </div>
          <p class="legenda">
            0 = negativo • w = fraco • 1+ a 4+ = positivo • nt = não testado •
            NR = não realizado. Vazio não é negativo.
          </p>
          <ConferenciaTabela
            :conferencia="ih.fenotipoConferencia"
            @confirmar="confirmar(ih.fenotipoConferencia)"
            @desfazer="desfazerConferencia(ih.fenotipoConferencia)"
          />

          <h4 class="subtitulo">Identificação de anticorpos irregulares</h4>
          <div class="tabela-rolavel" @focusin="pagina = 4">
            <table class="tabela">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Especificidade</th>
                  <th>Classe</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr v-for="(anticorpo, indice) in ih.anticorpos" :key="indice">
                  <td>
                    <CampoData
                      :model-value="anticorpo.data ?? undefined"
                      @update:model-value="
                        (valor) => {
                          anticorpo.data = valor || null;
                          marcarEditado(ih.anticorposConferencia);
                        }
                      "
                    />
                  </td>
                  <td>
                    <input
                      v-model="anticorpo.especificidade"
                      placeholder="Ex.: Anti-c"
                      @input="marcarEditado(ih.anticorposConferencia)"
                    />
                  </td>
                  <td>
                    <select
                      v-model="anticorpo.classe"
                      @change="marcarEditado(ih.anticorposConferencia)"
                    >
                      <option :value="null">—</option>
                      <option
                        v-for="opcao in classesAnticorpo"
                        :key="opcao.valor"
                        :value="opcao.valor"
                      >
                        {{ opcao.rotulo }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      class="icone-botao"
                      title="Remover linha"
                      @click="removerAnticorpo(ih, indice)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <button
            type="button"
            class="botao botao--leve"
            @click="adicionarAnticorpo(ih)"
          >
            <Plus :size="14" /> Adicionar anticorpo
          </button>
          <ConferenciaTabela
            :conferencia="ih.anticorposConferencia"
            @confirmar="confirmar(ih.anticorposConferencia)"
            @desfazer="desfazerConferencia(ih.anticorposConferencia)"
          />

          <div class="grade">
            <CampoRevisao :campo="ih.amostra" v-bind="eventos(ih.amostra)" />
            <CampoRevisao
              :campo="ih.metodologia"
              v-bind="eventos(ih.metodologia)"
            />
            <CampoRevisao
              :campo="ih.dataExame"
              tipo="date"
              v-bind="eventos(ih.dataExame)"
            />
            <CampoRevisao
              :campo="ih.solicitante"
              v-bind="eventos(ih.solicitante)"
            />
            <CampoRevisao
              class="grade__inteira"
              :campo="ih.responsavelTecnico"
              tipo="colaborador"
              v-bind="eventos(ih.responsavelTecnico)"
            />
          </div>
        </SecaoRevisao>

        <div v-if="revisaoEhMinha && !finalizada" class="adicionar-exame">
          <button
            v-for="documento in DOCUMENTOS_DA_FICHA.slice(1)"
            :key="documento"
            type="button"
            class="botao"
            @click="adicionarExame(documento)"
          >
            <Plus :size="14" /> {{ documento }}
          </button>
        </div>
      </div>
    </div>

    <div class="cartao">
      <ResumoImunohematologico :dados="dadosResumo" />
    </div>

    <footer class="acoes cartao">
      <div class="acoes__texto">
        <UserCheck :size="18" />
        <div>
          <strong>Conferência humana obrigatória</strong>
          <small v-if="!estaAutenticado" class="acoes__aviso">
            Faça login para salvar, recusar ou aprovar.
            <router-link :to="{ name: 'login' }">Entrar</router-link>
          </small>
          <small
            v-else-if="!revisaoEhMinha && !finalizada"
            class="acoes__aviso"
          >
            Inicie ou assuma a revisão (no topo da página) para salvar, recusar
            ou aprovar.
          </small>
          <small v-else-if="secoesAbertas.length && !finalizada" class="acoes__aviso">
            Salve ou cancele as seções abertas antes de aprovar: {{ secoesAbertas.join(", ") }}.
            <button type="button" class="acoes__ir" @click="mostrarOndeFalta">
              Mostrar onde
            </button>
          </small>
          <small v-else-if="falta" class="acoes__aviso">
            Indique se a ficha é de um paciente já cadastrado (na Identificação)
            antes de aprovar.
            <button type="button" class="acoes__ir" @click="mostrarOndeFalta">
              Mostrar onde
            </button>
          </small>
          <small v-else-if="conferencia.podeAprovar">
            {{ conferencia.resolvidos }} de {{ conferencia.total }} itens
            preenchidos ou conferidos • revise antes de aprovar.
          </small>
          <small v-else class="acoes__aviso">
            {{ conferencia.bloqueios.join(" ") }}
            <button type="button" class="acoes__ir" @click="mostrarOndeFalta">
              Mostrar onde
            </button>
          </small>
        </div>
      </div>
      <div class="acoes__botoes">
        <button
          type="button"
          class="botao"
          :disabled="salvando || !revisaoEhMinha"
          @click="recusar"
        >
          <Ban :size="14" /> Recusar
        </button>
        <button
          type="button"
          class="botao"
          :disabled="salvando || !revisaoEhMinha"
          @click="sinalizarPendencia"
        >
          <Flag :size="14" /> Sinalizar pendência
        </button>
        <button
          type="button"
          class="botao"
          :disabled="salvando || !revisaoEhMinha"
          @click="salvarRascunho"
        >
          Salvar rascunho
        </button>
        <button
          type="button"
          class="botao botao--primario"
          :disabled="salvando || !revisaoEhMinha"
          @click="aprovar"
        >
          <Check :size="14" /> Aprovar e salvar
        </button>
      </div>
    </footer>
  </section>
  <DialogoRecusa
    v-if="recusando"
    @confirmar="confirmarRecusa"
    @fechar="recusando = false"
  />
  <DialogoPesquisarPaciente
    v-if="pesquisandoPaciente"
    :nome-inicial="ficha.identificacao.nome.valor ?? ''"
    @selecionar="vincularPaciente"
    @fechar="pesquisandoPaciente = false"
  />
  <DialogoResumoAprovacao
    v-if="resumo"
    :previa="resumo.previa"
    :nome="ficha.identificacao.nome.valor ?? ''"
    @confirmar="responderResumo(true)"
    @fechar="responderResumo(false)"
  />
  <DialogoConfirmacao
    v-if="saindo"
    titulo="Sair sem salvar?"
    texto="Há alterações nesta ficha que ainda não foram salvas. Se sair agora, elas serão perdidas."
    rotulo-confirmar="Sair sem salvar"
    @confirmar="responderSaida(true)"
    @fechar="responderSaida(false)"
  />
  <DialogoPendencia
    v-if="pendenciando"
    @confirmar="confirmarPendencia"
    @fechar="pendenciando = false"
  />
  <DialogoConfirmacao
    v-if="assumindo && revisor"
    titulo="Assumir revisão"
    :texto="`${revisor.nome} está revisando esta ficha. Ao assumir, a revisão passa para você e fica registrada na auditoria.`"
    campo-texto="Por que você vai assumir? (opcional)"
    placeholder="Ex.: a colega está de folga"
    rotulo-confirmar="Assumir revisão"
    @confirmar="confirmarAssumir"
    @fechar="assumindo = false"
  />
</template>

<script lang="ts">
import {
  computed,
  defineComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from "vue-router";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  ClipboardCheck,
  ClipboardList,
  Flag,
  Link2,
  Minus,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
} from "@lucide/vue";
import PageHeader from "@/components/PageHeader.vue";
import ResumoImunohematologico from "@/components/ResumoImunohematologico.vue";
import CampoRevisao from "@/components/revisao/CampoRevisao.vue";
import ConferenciaTabela from "@/components/revisao/ConferenciaTabela.vue";
import DocumentoOriginal, {
  ArquivoDocumento,
} from "@/components/revisao/DocumentoOriginal.vue";
import SecaoRevisao from "@/components/revisao/SecaoRevisao.vue";
import {
  alteracoesDaIdentificacao,
  alteracoesDaImunohematologia,
  alteracoesDasTransfusoes,
  alteracoesDosKits,
  fichaDaExtracao,
  tiposDosKits,
} from "@/domain/conversaoApi";
import {
  ANTIGENOS_FICHA_FENOTIPAGEM,
  extrairAnticorpos,
  Reacao,
  REACOES,
} from "@/domain/fenotipo";
import { DadosImunohematologicos } from "@/domain/resumoImunohematologico";
import {
  CampoRevisavel,
  Conferencia,
  confirmarConferencia,
  criarFichaVazia,
  criarTransfusaoVazia,
  desfazerConferencia,
  doGrupo,
  MotivoRecusa,
  desfazerNaoConsta,
  desfazerEdicao,
  DOCUMENTOS_DA_FICHA,
  editarCampo,
  marcarNaoConsta,
  resumirConferencia,
  STATUS_FICHA,
  RESULTADOS_TESTE,
  RESULTADOS_PROVA_CRUZADA,
  FichaEmRevisao,
  ImunohematologiaRevisao,
  CLASSES_ANTICORPO,
  TransfusaoRevisao,
} from "@/domain/revisao";
import {
  aprovarFicha,
  previaAprovacao,
  PreviaAprovacaoApi,
  buscarFicha,
  recusarFicha,
  salvarAlteracoes,
  sinalizarPendenciaFicha,
  urlArquivoDocumento,
  assumirRevisao,
  iniciarRevisao,
  AlteracaoApi,
  buscarSemelhantes,
  PacienteSemelhanteApi,
  PendenciaApi,
  buscarFichaCompleta,
  FichaCompletaApi,
  listarInstituicoes,
  TransfusaoApi,
} from "@/services/api";
import DialogoPesquisarPaciente from "@/components/revisao/DialogoPesquisarPaciente.vue";
import DialogoResumoAprovacao from "@/components/revisao/DialogoResumoAprovacao.vue";
import {
  pendenciasBioRad,
  pendenciasIdentificacao,
  pendenciasImunohematologia,
  pendenciasTransfusoes,
} from "@/domain/pendenciasSecao";
import SecaoKits from "@/components/ficha-completa/SecaoKits.vue";
import SecaoPesquisas from "@/components/ficha-completa/SecaoPesquisas.vue";
import {
  compararComBanco,
  diferencasDaTransfusao,
  Divergencia,
  transfusaoDoBanco,
  identificacaoDoBanco,
  textoDoValor,
} from "@/domain/vinculoPaciente";
import {
  estaAutenticado,
  idUsuarioAtual,
  usuarioLogado,
} from "@/services/sessao";
import CampoData from "@/components/CampoData.vue";
import { formatarData, formatarDataHora } from "@/utils/formatacao";
import { avisar, fecharErros } from "@/composables/useAvisos";
import { mensagemErroLeitura } from "@/utils/erros";
import CampoColaborador from "@/components/revisao/CampoColaborador.vue";
import CampoCidade from "@/components/revisao/CampoCidade.vue";
import LegendaEstados from "@/components/revisao/LegendaEstados.vue";
import DialogoRecusa from "@/components/revisao/DialogoRecusa.vue";
import DialogoPendencia from "@/components/revisao/DialogoPendencia.vue";
import DialogoConfirmacao from "@/components/DialogoConfirmacao.vue";
import {
  OPCOES_ABO_RH,
  OPCOES_RACA,
  OPCOES_SEXO,
  ROTULO_ABO_RH,
  traduzirAboRh,
  traduzirResultadoTeste,
} from "@/domain/traducao";

interface Mensagem {
  tipo: "sucesso" | "info" | "alerta";
  texto: string;
}

function tipoPeloNome(nome: string): string {
  if (/\.pdf$/i.test(nome)) return "application/pdf";
  if (/\.png$/i.test(nome)) return "image/png";
  return "image/jpeg";
}

type Lado = "banco" | "ficha";
const lados: Lado[] = ["banco", "ficha"];

export default defineComponent({
  name: "RevisarFichaView",
  components: {
    AlertTriangle,
    ArrowLeft,
    Ban,
    Check,
    ClipboardCheck,
    ClipboardList,
    Flag,
    Link2,
    Minus,
    Plus,
    Search,
    Trash2,
    UserCheck,
    Users,
    PanelLeftClose,
    PanelLeftOpen,
    Pencil,
    DialogoPesquisarPaciente,
    SecaoKits,
    SecaoPesquisas,
    PageHeader,
    ResumoImunohematologico,
    CampoRevisao,
    ConferenciaTabela,
    DocumentoOriginal,
    SecaoRevisao,
    CampoData,
    CampoColaborador,
    CampoCidade,
    LegendaEstados,
    DialogoRecusa,
    DialogoPendencia,
    DialogoConfirmacao,
    DialogoResumoAprovacao,
  },
  setup() {
    const rota = useRoute();
    const roteador = useRouter();
    const ficha = reactive(criarFichaVazia());
    const pagina = ref(1);
    const mensagem = ref<Mensagem | null>(null);
    const arquivo = ref<ArquivoDocumento | null>(null);
    const fichaId = computed(
      () => (rota.params.fichaId as string | undefined) || null,
    );
    const carregando = ref(false);
    const salvando = ref(false);
    const revisor = ref<{ id: number; nome: string } | null>(null);
    // Motivo da última pendência: aparece enquanto a ficha está com pendência ou em revisão de novo.
    const pendencia = ref<PendenciaApi | null>(null);
    const pendenciaVisivel = computed(
      () => ficha.status === "COM_PENDENCIA" || ficha.status === "EM_REVISAO",
    );
    const original = ref<FichaEmRevisao | null>(null);
    const tiposNoBackend = ref<(string | null)[]>([]);
    const recusando = ref(false);
    const pendenciando = ref(false);
    const assumindo = ref(false);
    const semelhantes = ref<PacienteSemelhanteApi[]>([]);
    // undefined = ainda não escolheu; null = é outra pessoa (paciente novo); texto = id do paciente existente.
    const pacienteEscolhido = ref<string | null | undefined>(undefined);
    const falta = computed(
      () =>
        semelhantes.value.length > 0 && pacienteEscolhido.value === undefined,
    );

    // "Pesquisar paciente": ficha ligada a um paciente do banco. Os dados dele preenchem a revisão;
    // onde o cadastro e a ficha nova diferem, a revisora escolhe (divergencias) antes de aprovar.
    const pesquisandoPaciente = ref(false);
    const pdfOculto = ref(false);
    const vinculo = ref<FichaCompletaApi | null>(null);
    const divergencias = ref<Divergencia[]>([]);
    // Lado escolhido em cada divergência; o valor de cada lado pode ser corrigido na própria tabela
    const escolhas = ref<Record<string, Lado>>({});
    const pendentes = computed(
      () =>
        divergencias.value.filter((d) => escolhas.value[d.campo] === undefined)
          .length,
    );
    // Nome, nascimento ou mãe diferentes: talvez seja outra pessoa (alerta vermelho acima da tabela)
    const divergenciaCritica = computed(() => {
      const campos = divergencias.value
        .filter((d) => ["nome", "dataNascimento", "nomeMae"].includes(d.campo))
        .map((d, i) =>
          i
            ? ficha.identificacao[d.campo].rotulo.toLowerCase()
            : ficha.identificacao[d.campo].rotulo,
        );
      return campos.length
        ? `${new Intl.ListFormat("pt-BR").format(campos)} diverge${
            campos.length > 1 ? "m" : ""
          }`
        : "";
    });
    let identificacaoAntes: string | null = null;
    // Guardado na aba (sessionStorage) para o vínculo e as escolhas sobreviverem a recarregar a página.
    interface VinculoSalvo {
      pacienteId: string;
      escolhas: Record<string, string>;
      transfusoes?: string[]; // nº das doações do prontuário abertas em "Editar"
    }
    const chaveVinculo = () => `vinculo-ficha-${fichaId.value}`;
    function lerVinculo(): VinculoSalvo | null {
      try {
        return JSON.parse(sessionStorage.getItem(chaveVinculo()) ?? "null");
      } catch {
        return null;
      }
    }
    function gravarVinculo(dados: VinculoSalvo | null) {
      try {
        if (dados)
          sessionStorage.setItem(chaveVinculo(), JSON.stringify(dados));
        else sessionStorage.removeItem(chaveVinculo());
      } catch {
        /* sem sessionStorage o vínculo vale só até recarregar */
      }
    }

    async function vincularPaciente(id: string) {
      try {
        const completo = await buscarFichaCompleta(id);
        // Trocou de paciente: volta a identificação lida da ficha antes de comparar com o novo
        if (identificacaoAntes)
          Object.assign(ficha.identificacao, JSON.parse(identificacaoAntes));
        else identificacaoAntes = JSON.stringify(ficha.identificacao);
        const salvo = lerVinculo();
        const anteriores = salvo?.pacienteId === id ? salvo.escolhas : {};
        const banco = identificacaoDoBanco(completo.paciente);
        const comparacao = compararComBanco(ficha.identificacao, banco);
        comparacao.preencher.forEach((campo) =>
          editarCampo(ficha.identificacao[campo], banco[campo] ?? ""),
        );
        divergencias.value = comparacao.divergencias;
        escolhas.value = {};
        vinculo.value = completo;
        pacienteEscolhido.value = id;
        editandoTransfusoes.value = (salvo?.pacienteId === id && salvo.transfusoes) || [];
        gravarVinculo({ pacienteId: id, escolhas: {}, transfusoes: editandoTransfusoes.value });
        // Recarregou a página: reaplica o que a revisora já tinha escolhido
        divergencias.value
          .filter((d) => lados.includes(anteriores[d.campo] as Lado))
          .forEach((d) => escolherValor(d, anteriores[d.campo] as Lado));
        if (pendentes.value) {
          avisar(
            "alerta",
            `${pendentes.value} campo(s) diferentes do cadastro. Escolha o valor certo ` +
              "na Identificação antes de aprovar.",
          );
        }
      } catch (e) {
        avisar("erro", (e as Error).message);
      }
    }

    function escolherValor(d: Divergencia, lado: Lado) {
      editarCampo(ficha.identificacao[d.campo], d[lado]);
      escolhas.value = { ...escolhas.value, [d.campo]: lado };
      const salvo = lerVinculo();
      if (salvo)
        gravarVinculo({
          ...salvo,
          escolhas: { ...salvo.escolhas, [d.campo]: lado },
        });
    }

    // Corrigir um valor na tabela já escolhe esse lado
    function editarDivergencia(d: Divergencia, lado: Lado, valor: string | null | Event) {
      d[lado] = valor instanceof Event ? (valor.target as HTMLInputElement).value : (valor ?? "");
      escolherValor(d, lado);
    }

    function escolherTodos(lado: Lado) {
      divergencias.value.forEach((d) => escolherValor(d, lado));
    }

    function desvincular() {
      if (identificacaoAntes)
        Object.assign(ficha.identificacao, JSON.parse(identificacaoAntes));
      identificacaoAntes = null;
      vinculo.value = null;
      divergencias.value = [];
      pacienteEscolhido.value = undefined;
      gravarVinculo(null);
    }

    // Escolher um dos "possíveis pacientes" também puxa os dados dele
    watch(pacienteEscolhido, (id) => {
      if (typeof id === "string" && id !== vinculo.value?.paciente.id)
        vincularPaciente(id);
    });

    // Instituições ativas para o select. Sem cidade, a instituição vale como Cuiabá / MT (todas são de lá).
    const instituicoes = ref<string[]>([]);
    listarInstituicoes()
      .then((lista) => {
        instituicoes.value = lista.map((i) => i.nome);
      })
      .catch(() => undefined);
    function escolherInstituicao(linha: TransfusaoRevisao) {
      if (linha.instituicaoDestino && !linha.destino)
        linha.destino = "Cuiabá / MT";
      marcarEditado(ficha.transfusoesConferencia);
    }

    const kitsNoBanco = (documento: string) =>
      !vinculo.value
        ? []
        : documento === "ID-DiaPanel"
        ? vinculo.value.kitsDiaPanel
        : vinculo.value.kitsDiaCell;
    const revisaoEhMinha = computed(
      () =>
        ficha.status === "EM_REVISAO" &&
        revisor.value !== null &&
        String(revisor.value.id) === idUsuarioAtual.value,
    );

    const conferencia = computed(() => resumirConferencia(ficha));
    const percentual = computed(() =>
      Math.round(
        (conferencia.value.resolvidos / conferencia.value.total) * 100,
      ),
    );
    const finalizada = computed(
      () => ficha.status === "VALIDADA" || ficha.status === "RECUSADA",
    );

    const titulo = computed(() => {
      const nome = ficha.identificacao.nome.valor;
      return nome ? `Revisar ficha de ${nome}` : "Revisar ficha";
    });

    const subtitulo = computed(() =>
      arquivo.value
        ? `${arquivo.value.nome} • ficha de ${
            DOCUMENTOS_DA_FICHA.length
          } páginas: ${DOCUMENTOS_DA_FICHA.join(", ")}`
        : "Selecione o documento digitalizado e preencha os campos conforme o original.",
    );

    const statusFicha = computed(() => STATUS_FICHA[ficha.status]);

    // Seção sem nada lido pela IA vem recolhida (ficha nova digitada à mão abre tudo).
    const semLeitura = (itens: Conferencia[]) =>
      !!fichaId.value && itens.every((c) => c.estado === "vazio");

    // Mini-índice: mesma numeração das seções, para pular direto para uma delas.
    const indiceSecoes = computed(() => [
      { numero: 1, titulo: "Identificação" },
      { numero: 2, titulo: "Ficha transfusional" },
      ...ficha.pesquisas.map((pesquisa, i) => ({
        numero: i + 3,
        titulo: pesquisa.documento,
      })),
      ...ficha.imunohematologias.map((_, j) => ({
        numero: ficha.pesquisas.length + 3 + j,
        titulo: "Pesquisa imuno-hematológica",
      })),
    ]);

    // Sugestões de hemocomponente: siglas comuns + as que já aparecem nesta ficha (o campo continua livre).
    const SIGLAS_HEMOCOMPONENTE = [
      "CH",
      "CHD",
      "CHDF",
      "CHF",
      "CHI",
      "CP",
      "CPAF",
      "PFC",
      "CRIO",
    ];
    const hemocomponentes = computed(() =>
      Array.from(
        new Set([
          ...SIGLAS_HEMOCOMPONENTE,
          ...ficha.transfusoes
            .map((t) => t.tipoHemocomponente?.trim().toUpperCase())
            .filter((t): t is string => !!t),
        ]),
      ),
    );

    function irParaSecao(numero: number) {
      document
        .getElementById(`secao-${numero}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function trocarArquivo(novo: ArquivoDocumento | null) {
      if (arquivo.value?.url.startsWith("blob:"))
        URL.revokeObjectURL(arquivo.value.url);
      arquivo.value = novo;
      pagina.value = 1;
    }

    function selecionarArquivo(novo: File) {
      trocarArquivo({
        nome: novo.name,
        tipo: novo.type,
        url: URL.createObjectURL(novo),
      });
    }

    async function carregar(id: string | null) {
      mensagem.value = null;
      if (!id) {
        Object.assign(ficha, criarFichaVazia());
        revisor.value = null;
        original.value = null;
        tiposNoBackend.value = [];
        semelhantes.value = [];
        trocarArquivo(null);
        return;
      }
      carregando.value = true;
      try {
        const detalhe = await buscarFicha(id);
        Object.assign(ficha, fichaDaExtracao(detalhe));
        original.value = fichaDaExtracao(detalhe);
        tiposNoBackend.value = tiposDosKits(detalhe);
        revisor.value = detalhe.revisor;
        pendencia.value = detalhe.pendencia ?? null;
        vinculo.value = null;
        divergencias.value = [];
        identificacaoAntes = null;
        const salvo = lerVinculo();
        if (salvo && detalhe.status === "EM_REVISAO")
          vincularPaciente(salvo.pacienteId);
        carregarSemelhantes();
        const nomeArquivo = detalhe.documento.nomeOriginal;
        trocarArquivo({
          nome: nomeArquivo,
          tipo: tipoPeloNome(nomeArquivo),
          url: urlArquivoDocumento(detalhe.documento.id),
        });
        if (detalhe.erroLeitura)
          mensagem.value = {
            tipo: "alerta",
            texto: `Leitura da IA: ${mensagemErroLeitura(detalhe.erroLeitura)}`,
          };
      } catch (erro) {
        mensagem.value = { tipo: "alerta", texto: (erro as Error).message };
      } finally {
        carregando.value = false;
      }
    }

    async function comecarRevisao() {
      if (!fichaId.value) return;
      salvando.value = true;
      try {
        const resposta = await iniciarRevisao(fichaId.value);
        ficha.status = resposta.status;
        revisor.value = resposta.revisor;
        avisar("sucesso", "Revisão iniciada. A ficha agora está com você.");
      } catch (e) {
        avisar("erro", (e as Error).message);
      } finally {
        salvando.value = false;
      }
    }

    function tomarRevisao() {
      assumindo.value = true;
    }

    async function confirmarAssumir(justificativa: string | null) {
      assumindo.value = false;
      if (!fichaId.value) return;
      salvando.value = true;
      try {
        const resposta = await assumirRevisao(fichaId.value, justificativa);
        revisor.value = resposta.revisor;
        avisar("sucesso", "Você assumiu a revisão desta ficha.");
      } catch (e) {
        avisar("erro", (e as Error).message);
      } finally {
        salvando.value = false;
      }
    }

    watch(fichaId, carregar, { immediate: true });

    // Há algo diferente do que está gravado no backend (só conta para quem está revisando).
    const temAlteracoes = () =>
      revisaoEhMinha.value && !finalizada.value && alteracoesPendentes().length > 0;

    // Sair por link ou pelo voltar do navegador com alterações não salvas: pergunta antes.
    const saindo = ref<((sair: boolean) => void) | null>(null);
    function confirmarSaida() {
      if (!temAlteracoes()) return true;
      return new Promise<boolean>((resolver) => { saindo.value = resolver; });
    }
    function responderSaida(sair: boolean) {
      saindo.value?.(sair);
      saindo.value = null;
    }
    onBeforeRouteLeave(confirmarSaida);
    onBeforeRouteUpdate(confirmarSaida);

    // Fechar ou recarregar a aba com alterações não salvas: o navegador pergunta.
    function avisarAntesDeSair(evento: BeforeUnloadEvent) {
      if (temAlteracoes()) {
        evento.preventDefault();
        evento.returnValue = "";
      }
    }

    onMounted(() => window.addEventListener("beforeunload", avisarAntesDeSair));
    onBeforeUnmount(() => {
      window.removeEventListener("beforeunload", avisarAntesDeSair);
      trocarArquivo(null);
    });

    const dadosResumo = computed<DadosImunohematologicos>(() => {
      const dados = ficha.imunohematologias[0];
      const fator =
        dados.fatorRh.valor === "Positivo"
          ? "+"
          : dados.fatorRh.valor === "Negativo"
          ? "-"
          : "";
      const grupoDaPagina4 = dados.grupoSanguineo.valor
        ? `${dados.grupoSanguineo.valor}${fator}`
        : null;
      return {
        racaCor: ficha.identificacao.racaCor.valor,
        aboRh: ficha.identificacao.aboRh.valor ?? grupoDaPagina4,
        fenotipo: dados.fenotipo,
        anticorpos: [
          ...ficha.imunohematologias.flatMap((p) =>
            p.anticorpos.flatMap((a) => extrairAnticorpos(a.especificidade)),
          ),
          ...ficha.pesquisas.flatMap((p) =>
            extrairAnticorpos(p.interpretacao.valor),
          ),
        ],
      };
    });

    // Valor do campo no cadastro do paciente vinculado (só Identificação)
    function valorDoBanco(campo: CampoRevisavel) {
      if (!vinculo.value) return undefined;
      const banco = identificacaoDoBanco(vinculo.value.paciente);
      const k = (Object.keys(banco) as (keyof typeof banco)[]).find((k) => ficha.identificacao[k] === campo);
      return (k && banco[k]) || undefined;
    }

    function eventos(campo: CampoRevisavel) {
      return {
        // Campo diferente do cadastro: só se edita na tabela do vínculo
        inert: divergencias.value.some((d) => ficha.identificacao[d.campo] === campo) || undefined,
        valorBanco: valorDoBanco(campo),
        onAtualizar: (valor: string) => editarCampo(campo, valor),
        onDesfazerEdicao: () => desfazerEdicao(campo),
        onConfirmar: () => confirmarConferencia(campo),
        onDesfazerConferencia: () => desfazerConferencia(campo),
        onNaoConsta: () => marcarNaoConsta(campo),
        onDesfazerNaoConsta: () => desfazerNaoConsta(campo),
        onFoco: (numero: number) => {
          pagina.value = numero;
        },
      };
    }

    function confirmar(item: Conferencia) {
      confirmarConferencia(item);
    }

    function marcarEditado(item: Conferencia) {
      item.estado = "editado";
    }

    function alterarFenotipo(ih: ImunohematologiaRevisao, antigeno: string, evento: Event) {
      const valor = (evento.target as HTMLSelectElement).value;
      ih.fenotipo[antigeno] = valor ? (valor as Reacao) : null;
      marcarEditado(ih.fenotipoConferencia);
    }

    // Card novo de exame (DiaCell, DiaPanel ou pesquisa da pág. 4), já aberto.
    const novos = new WeakSet<object>();
    function adicionarExame(documento: string) {
      const vazia = criarFichaVazia();
      const lista: object[] = documento === "Pesquisa imuno-hematológica" ? ficha.imunohematologias : ficha.pesquisas;
      const novo = documento === "Pesquisa imuno-hematológica" ? vazia.imunohematologias[0] : vazia.pesquisas.find((p) => p.documento === documento);
      if (!novo) return;
      lista.push(novo);
      novos.add(lista[lista.length - 1]);
    }

    function adicionarTransfusao() {
      ficha.transfusoes.push(criarTransfusaoVazia());
      marcarEditado(ficha.transfusoesConferencia);
    }

    // Transfusões já no prontuário ficam no topo da tabela, só leitura até clicar em Editar.
    // A linha da ficha com o mesmo nº de doação é a que edita (começa com os valores do banco).
    const editandoTransfusoes = ref<string[]>([]);
    const linhasTransfusao = computed(() => {
      const doBanco = vinculo.value?.transfusoes ?? [];
      const numeros = doBanco.map((t) => t.numeroDoacao);
      return [
        ...doBanco.map((t) => {
          const linha = ficha.transfusoes.find((l) => l.numeroDoacao?.trim() === t.numeroDoacao);
          const difere = linha ? diferencasDaTransfusao(linha, t) : [];
          return { t, linha, difere, aberta: !!linha && editandoTransfusoes.value.includes(t.numeroDoacao) };
        }),
        ...ficha.transfusoes
          .filter((l) => !numeros.includes(l.numeroDoacao?.trim() ?? ""))
          .map((linha) => ({ t: null, linha, difere: [] as string[], aberta: true })),
      ];
    });

    // Conferência ao salvar a tabela: linha já no prontuário e fechada não é conferida (na aprovação volta ao
    // valor do banco); na aberta em "Editar", o responsável não muda e também não é conferido.
    function pendenciasDaTabela() {
      const noBanco = (vinculo.value?.transfusoes ?? []).map((t) => t.numeroDoacao);
      const numero = (l: TransfusaoRevisao) => l.numeroDoacao?.trim() ?? "";
      // Doação lida duas vezes (mesma tabela em duas páginas): só a primeira linha aparece na tela
      const linhas = ficha.transfusoes.filter(
        (l, i, todas) =>
          !noBanco.includes(numero(l)) ||
          (editandoTransfusoes.value.includes(numero(l)) && todas.findIndex((o) => numero(o) === numero(l)) === i),
      );
      return pendenciasTransfusoes(linhas, { grsRhd: Object.values(ROTULO_ABO_RH) as string[], instituicaoDestino: instituicoes.value }, noBanco);
    }

    function editarTransfusao(t: TransfusaoApi) {
      const linha = ficha.transfusoes.find((l) => l.numeroDoacao?.trim() === t.numeroDoacao);
      if (linha) Object.assign(linha, transfusaoDoBanco(t));
      else ficha.transfusoes.push(transfusaoDoBanco(t));
      abrirTransfusoes([...editandoTransfusoes.value, t.numeroDoacao]);
    }

    function abrirTransfusoes(numeros: string[]) {
      editandoTransfusoes.value = numeros;
      const salvo = lerVinculo();
      if (salvo) gravarVinculo({ ...salvo, transfusoes: numeros });
    }

    function manterTransfusao(t: TransfusaoApi, linha: TransfusaoRevisao) {
      Object.assign(linha, transfusaoDoBanco(t));
      abrirTransfusoes(editandoTransfusoes.value.filter((n) => n !== t.numeroDoacao));
      marcarEditado(ficha.transfusoesConferencia);
    }

    function removerTransfusao(indice: number) {
      ficha.transfusoes.splice(indice, 1);
      marcarEditado(ficha.transfusoesConferencia);
    }

    function adicionarAnticorpo(ih: ImunohematologiaRevisao) {
      ih.anticorpos.push({
        data: null,
        especificidade: null,
        classe: null,
      });
      marcarEditado(ih.anticorposConferencia);
    }

    function removerAnticorpo(ih: ImunohematologiaRevisao, indice: number) {
      ih.anticorpos.splice(indice, 1);
      marcarEditado(ih.anticorposConferencia);
    }

    // Executa uma ação no backend; sem ficha enviada pelo Upload não há onde gravar.
    async function executar(
      acao: (id: string) => Promise<unknown>,
      sucesso: Mensagem,
    ) {
      if (!fichaId.value) {
        avisar(
          "erro",
          "Esta ficha não foi enviada pela tela de Upload, então ainda não existe no banco. " +
            "Envie o arquivo pelo Upload: ele passa pela IA e aparece na fila de revisão.",
        );
        return false;
      }
      salvando.value = true;
      try {
        await acao(fichaId.value);
        avisar(sucesso.tipo, sucesso.texto);
        return true;
      } catch (erro) {
        avisar("erro", (erro as Error).message);
        return false;
      } finally {
        salvando.value = false;
      }
    }

    // Depois de tentar aprovar com algo faltando, os campos que bloqueiam ficam com borda vermelha.
    const mostrarErros = ref(false);

    async function mostrarOndeFalta() {
      mostrarErros.value = true;
      await nextTick();
      document
        .querySelector(
          ".revisao--erros .campo--erro, .revisao--erros .campo--incerto, .semelhante--erro, .revisao--erros .secao--editando",
        )
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    // Seções abertas em edição (Salvar/Cancelar): o Aprovar fica travado até salvar ou cancelar todas.
    const editandoSecoes = reactive(new Map<number, string>());
    function marcarSecao(numero: number, titulo: string, editando: boolean) {
      if (editando) editandoSecoes.set(numero, `${numero}. ${titulo}`);
      else editandoSecoes.delete(numero);
    }
    const secoesAbertas = computed(() =>
      [...editandoSecoes.entries()].sort((a, b) => a[0] - b[0]).map(([, titulo]) => titulo),
    );

    // Resumo do que o aprovar vai gravar; a aprovação só segue se a revisora confirmar.
    const resumo = ref<{ previa: PreviaAprovacaoApi; responder: (ok: boolean) => void } | null>(null);
    function responderResumo(ok: boolean) {
      resumo.value?.responder(ok);
      resumo.value = null;
    }

    async function aprovar() {
      if (!fichaId.value) return;
      if (secoesAbertas.value.length) {
        avisar("erro", `Salve ou cancele as seções abertas antes de aprovar: ${secoesAbertas.value.join(", ")}.`);
        mostrarOndeFalta();
        return;
      }
      if (pendentes.value) {
        avisar(
          "erro",
          "Escolha o valor certo nos campos diferentes do cadastro (na Identificação) antes de aprovar.",
        );
        mostrarOndeFalta();
        return;
      }
      if (falta.value || !conferencia.value.podeAprovar) {
        avisar(
          "erro",
          falta.value
            ? "Indique se a ficha é de um paciente já cadastrado antes de aprovar."
            : conferencia.value.bloqueios.join(" "),
        );
        mostrarOndeFalta();
        return;
      }
      // Doação já no prontuário que não foi aberta em "Editar": a linha da ficha não muda o banco
      vinculo.value?.transfusoes.forEach((t) => {
        const linha = ficha.transfusoes.find((l) => l.numeroDoacao?.trim() === t.numeroDoacao);
        if (linha && !editandoTransfusoes.value.includes(t.numeroDoacao)) Object.assign(linha, transfusaoDoBanco(t));
      });
      // Testes sem resultado viram NR no backend, só ao aprovar (o resumo avisa quantos)
      salvando.value = true;
      try {
        // O backend aprova o que está gravado nele: primeiro salva as correções pendentes.
        const alteracoes = alteracoesPendentes();
        if (alteracoes.length > 0) {
          await salvarAlteracoes(fichaId.value, alteracoes);
          marcarComoSalvo(alteracoes);
        }

        const previa = await previaAprovacao(fichaId.value, pacienteEscolhido.value ?? null);
        const confirmou = await new Promise<boolean>((responder) => {
          resumo.value = { previa, responder };
        });
        if (!confirmou) return;

        const resultado = await aprovarFicha(
          fichaId.value,
          pacienteEscolhido.value ?? null,
        );
        ficha.status = "VALIDADA";
        revisor.value = null;
        gravarVinculo(null);

        const g = resultado.gravacao;
        const paciente = g.pacienteCriado
          ? "Paciente novo cadastrado"
          : "Ficha ligada ao paciente já cadastrado";
        fecharErros();
        avisar(
          "sucesso",
          `Ficha aprovada. ${paciente}; ${g.transfusoesCriadas} transfusão(ões) e ` +
            `${g.pesquisasCriadas} pesquisa(s) gravadas no prontuário.`,
        );
        resultado.avisos.forEach((aviso) => avisar("alerta", aviso));

        roteador.push({
          name: "prontuarios",
          params: { pacienteId: g.pacienteId },
        });
      } catch (e) {
        avisar("erro", (e as Error).message);
      } finally {
        salvando.value = false;
      }
    }

    // O que mudou desde a última vez que a ficha foi gravada no backend.
    function alteracoesPendentes(): AlteracaoApi[] {
      if (!original.value) return [];
      return [
        ...alteracoesDaIdentificacao(original.value, ficha),
        ...alteracoesDasTransfusoes(
          original.value.transfusoes,
          ficha.transfusoes,
        ),
        ...alteracoesDaImunohematologia(original.value, ficha),
        ...alteracoesDosKits(original.value, ficha, tiposNoBackend.value),
      ];
    }

    // Depois de gravar: a "foto do antes" passa a ser a ficha como está agora.
    function marcarComoSalvo(alteracoes: AlteracaoApi[]) {
      if (original.value) alteracoesDaImunohematologia(original.value, ficha, true); // numera as pesquisas novas
      original.value = JSON.parse(JSON.stringify(ficha));
      // Kit criado agora: guarda o tipo na posição dele, para o próximo salvamento alterar em vez de criar outro.
      for (const alteracao of alteracoes) {
        const posicao = alteracao.campo.match(/^kits\[(\d+)\]$/);
        if (posicao)
          tiposNoBackend.value[Number(posicao[1])] = (
            alteracao.valor as { tipo: string }
          ).tipo;
      }
      carregarSemelhantes();
    }

    async function carregarSemelhantes() {
      if (!fichaId.value) return;
      try {
        semelhantes.value = await buscarSemelhantes(fichaId.value);
      } catch {
        semelhantes.value = [];
      }
      if (!vinculo.value) pacienteEscolhido.value = undefined;
    }

    async function salvarRascunho() {
      const alteracoes = alteracoesPendentes();
      if (alteracoes.length === 0) {
        avisar("info", "Nada foi alterado desde o último salvamento.");
        return true;
      }
      const ok = await executar((id) => salvarAlteracoes(id, alteracoes), {
        tipo: "sucesso",
        texto: `${alteracoes.length} campo(s) salvo(s). A ficha continua com você.`,
      });
      if (ok) marcarComoSalvo(alteracoes);
      return ok;
    }

    function sinalizarPendencia() {
      pendenciando.value = true;
    }

    async function confirmarPendencia(motivo: string) {
      pendenciando.value = false;
      const ok = await executar((id) => sinalizarPendenciaFicha(id, motivo), {
        tipo: "alerta",
        texto: "Ficha marcada com pendência e devolvida à fila.",
      });
      if (ok) {
        ficha.status = "COM_PENDENCIA";
        revisor.value = null;
        const quem = usuarioLogado.value;
        pendencia.value = {
          motivo,
          sinalizadoPor: quem ? { id: quem.id, nome: quem.nome } : null,
          sinalizadoEm: new Date().toISOString(),
        };
      }
    }

    function recusar() {
      recusando.value = true;
    }

    async function confirmarRecusa(escolha: {
      motivo: MotivoRecusa;
      observacao: string | null;
    }) {
      recusando.value = false;
      const ok = await executar(
        (id) => recusarFicha(id, escolha.motivo, escolha.observacao),
        {
          tipo: "alerta",
          texto: "Ficha recusada. Ela saiu da fila e não entra no prontuário.",
        },
      );
      if (ok) {
        ficha.status = "RECUSADA";
        revisor.value = null;
      }
    }

    return {
      fichaVazia: criarFichaVazia,
      pendenciasIdentificacao,
      pendenciasTransfusoes,
      pendenciasBioRad,
      pendenciasImunohematologia,
      marcarSecao,
      secoesAbertas,
      resumo,
      responderResumo,
      saindo,
      responderSaida,
      mostrarErros,
      mostrarOndeFalta,
      pendencia,
      pendenciaVisivel,
      formatarDataHora,
      ficha,
      novos,
      adicionarExame,
      DOCUMENTOS_DA_FICHA,
      pagina,
      mensagem,
      arquivo,
      carregando,
      salvando,
      finalizada,
      conferencia,
      percentual,
      fichaId,
      revisor,
      revisaoEhMinha,
      comecarRevisao,
      tomarRevisao,
      estaAutenticado,
      titulo,
      subtitulo,
      statusFicha,
      dadosResumo,
      indiceSecoes,
      semLeitura,
      doGrupo,
      irParaSecao,
      selecionarArquivo,
      eventos,
      confirmar,
      desfazerConferencia,
      marcarEditado,
      alterarFenotipo,
      adicionarTransfusao,
      removerTransfusao,
      adicionarAnticorpo,
      removerAnticorpo,
      aprovar,
      salvarRascunho,
      sinalizarPendencia,
      recusar,
      recusando,
      confirmarRecusa,
      pendenciando,
      confirmarPendencia,
      assumindo,
      confirmarAssumir,
      semelhantes,
      pacienteEscolhido,
      falta,
      formatarData,
      pesquisandoPaciente,
      vinculo,
      divergencias,
      escolhas,
      pdfOculto,
      linhasTransfusao,
      pendenciasDaTabela,
      colunasTransfusao: ["Data do envio", "Hemocomp.", "Nº da doação", "GR.S/RhD", "Vol (ml)", "PAI",
        "Prova cruzada", "Destino", "Instituição", "Responsável"],
      editarTransfusao,
      manterTransfusao,
      lados,
      opcoesDivergencia: { sexo: OPCOES_SEXO, racaCor: OPCOES_RACA, aboRh: OPCOES_ABO_RH } as Record<string, typeof OPCOES_SEXO>,
      editarDivergencia,
      pendentes,
      divergenciaCritica,
      vincularPaciente,
      escolherValor,
      escolherTodos,
      desvincular,
      kitsNoBanco,
      textoDoValor,
      traduzirAboRh,
      traduzirResultadoTeste,
      instituicoes,
      escolherInstituicao,
      foraDaLista: (valor: string | null, lista: string[]) =>
        !!valor && !lista.includes(valor),
      antigenos: ANTIGENOS_FICHA_FENOTIPAGEM,
      reacoes: REACOES,
      colunasReacao: ["coombs", "enzima", "frio"] as const,
      opcoesTeste: RESULTADOS_TESTE,
      opcoesProvaCruzada: RESULTADOS_PROVA_CRUZADA,
      classesAnticorpo: CLASSES_ANTICORPO,
      opcoesRacaCor: OPCOES_RACA,
      opcoesAboRh: OPCOES_ABO_RH,
      opcoesGrupo: ["A", "B", "AB", "O"].map((g) => ({ valor: g, rotulo: g })),
      opcoesPositivoNegativo: ["Positivo", "Negativo"].map((v) => ({
        valor: v,
        rotulo: v,
      })),
      opcoesSexo: OPCOES_SEXO,
      gruposRh: Object.values(ROTULO_ABO_RH) as string[],
      hemocomponentes,
      rotulosCoincide: {
        nome: "nome",
        dataNascimento: "data de nascimento",
        nomeMae: "nome da mãe",
      } as Record<string, string>,
    };
  },
});
</script>

<style scoped>
.tabela select[aria-invalid="true"] {
  border-color: var(--cor-primaria);
}
.revisao {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Depois de tentar aprovar: borda vermelha no que bloqueia a aprovação. */
.revisao--erros :deep(.campo--erro input),
.revisao--erros :deep(.campo--erro select),
.revisao--erros :deep(.campo--incerto input),
.revisao--erros :deep(.campo--incerto select) {
  border-color: #c62828;
  box-shadow: 0 0 0 2px rgba(192, 57, 43, 0.15);
}

.revisao--erros :deep(.campo--erro .campo__nota)::after {
  content: " • obrigatório para aprovar";
  color: #c62828;
}

.semelhante--erro,
.revisao--erros .secao--editando {
  outline: 2px solid #c62828;
  outline-offset: 2px;
}

.acoes__ir {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--cor-primaria);
  text-decoration: underline;
  cursor: pointer;
}

.pendencia {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.pendencia p {
  margin: 4px 0 0;
}

.revisor {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.revisao__trilha {
  margin: 0 0 -12px;
  font-size: 12px;
  color: var(--cor-texto-suave);
}

/* Acompanha a rolagem da página */
.progresso {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  padding: 14px 20px;
}

.progresso .progresso__legenda {
  flex-basis: 100%;
  margin: 0;
}

.progresso__pdf {
  margin-left: auto;
}

.progresso__icone {
  color: var(--cor-primaria);
}

.progresso__barra {
  flex: 0 1 260px;
  height: 6px;
  border-radius: 3px;
  background: var(--cor-neutro-suave);
  overflow: hidden;
}

.progresso__barra span {
  display: block;
  height: 100%;
  background: var(--cor-sucesso);
  transition: width 0.2s;
}

.progresso__numeros,
.progresso__dica {
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.mensagem {
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--raio);
  font-size: 13px;
}

.mensagem--sucesso {
  background: var(--cor-sucesso-suave);
  color: var(--cor-sucesso);
}

.mensagem--info {
  background: var(--cor-info-suave);
  color: var(--cor-info);
}

.mensagem--alerta {
  background: var(--cor-alerta-suave);
  color: var(--cor-alerta);
}

.revisao__colunas {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
  gap: 24px;
  align-items: start;
}

.revisao__colunas--sem-pdf {
  grid-template-columns: 1fr;
}

.revisao__documento {
  position: sticky;
  top: 150px; /* abaixo da barra de progresso + legenda fixas */
}

.dados__cabecalho {
  display: flex;
  justify-content: space-between;
}

.dados__cabecalho h2 {
  font-size: 18px;
}

.dados__cabecalho p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.dados__ia {
  color: var(--cor-primaria);
}

.alerta {
  display: flex;
  gap: 10px;
  margin: 20px 0 8px;
  padding: 14px 16px;
  border-radius: var(--raio);
  background: var(--cor-alerta-suave);
  color: var(--cor-alerta);
  font-size: 13px;
}

.alerta svg {
  flex-shrink: 0;
}

.indice {
  position: sticky;
  top: 8px;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  background: var(--cor-superficie);
  box-shadow: 0 4px 12px rgba(31, 35, 40, 0.06);
}

.indice__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 4px;
  border: 0;
  border-radius: 999px;
  background: var(--cor-fundo);
  font: inherit;
  font-size: 12px;
  color: var(--cor-texto);
  cursor: pointer;
}

.indice__item:hover {
  background: var(--cor-primaria-suave);
  color: var(--cor-primaria);
}

.indice__item span {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--cor-primaria);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}

.grade {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 20px;
}

.grade__inteira {
  grid-column: 1 / -1;
}

.semelhante {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: var(--raio);
  background: var(--cor-fundo);
  color: var(--cor-texto-suave);
}

.semelhante div {
  flex: 1;
}

.semelhante strong {
  display: block;
  font-size: 13px;
  color: var(--cor-texto);
}

.semelhante small {
  font-size: 12px;
}

.semelhante__opcao {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  background: var(--cor-superficie);
  font-size: 13px;
  color: var(--cor-texto);
  cursor: pointer;
}

.nome-paciente {
  display: flex;
  align-items: center;
  gap: 8px;
}

.nome-paciente > :first-child {
  flex: 1;
}

.vinculo {
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  overflow: hidden;
  font-size: 13px;
}

.vinculo__topo {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}

.vinculo__topo div {
  flex: 1;
}

.vinculo__topo small {
  display: block;
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.vinculo__alerta {
  display: flex;
  gap: 10px;
  margin: 0 16px 12px;
  padding: 12px 14px;
  border: 1px solid #f5c2c7;
  border-radius: var(--raio);
  background: #fdecee;
  color: #b42318;
}

.vinculo__tabela {
  width: 100%;
  border-collapse: collapse;
  background: var(--cor-fundo);
}

.vinculo__tabela th {
  padding: 10px 16px;
  font-size: 11px;
  text-align: left;
  text-transform: uppercase;
  color: var(--cor-texto-suave);
}

.vinculo__tabela td {
  padding: 6px 16px;
  border-top: 1px solid var(--cor-borda);
}

.vinculo__tabela tbody td:first-child {
  font-weight: 600;
}

.grade [inert] {
  opacity: 0.6;
}

.vinculo__opcao > .campo-cidade {
  flex: 1;
}

.vinculo__opcao input:not([type="radio"]),
.vinculo__opcao select {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  font: inherit;
}

.vinculo__opcao {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  background: var(--cor-superficie);
  cursor: pointer;
}

.vinculo__rodape {
  padding: 10px 16px;
  text-align: right;
  color: var(--cor-texto-suave);
}

.vinculo__rodape span {
  float: left;
  line-height: 32px;
}

.vinculo__rodape .botao {
  margin-left: 8px;
}

.no-banco {
  margin-bottom: 12px;
  font-size: 13px;
}

.no-banco summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--cor-texto-suave);
}

.tabela .grupo td {
  padding-top: 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--cor-texto-suave);
}

.ja-no-banco {
  display: block;
  font-size: 11px;
  color: #b26a00;
}

.semelhante__opcao span {
  flex: 1;
}

.semelhante__opcao small {
  display: block;
  margin-top: 2px;
}

.subtitulo {
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 600;
}

.tabela-rolavel {
  overflow-x: auto;
}

.tabela {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.tabela th {
  padding: 8px 6px;
  background: var(--cor-fundo);
  font-weight: 600;
  text-align: left;
  color: var(--cor-texto-suave);
  white-space: nowrap;
}

.tabela td {
  padding: 4px;
  border-bottom: 1px solid var(--cor-borda);
}

.tabela input,
.tabela select {
  width: 100%;
  min-width: 90px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--cor-borda);
  border-radius: 6px;
  font: inherit;
  background: var(--cor-superficie);
}

.tabela input.curto {
  min-width: 60px;
}

.tabela--compacta select {
  min-width: 70px;
}

.tabela--compacta tbody th {
  background: none;
  border-bottom: 1px solid var(--cor-borda);
}

.fenotipo {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  gap: 8px;
}

.fenotipo__celula {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  color: var(--cor-texto-suave);
}

.fenotipo__celula select {
  height: 32px;
  padding: 0 4px;
  border: 1px solid var(--cor-borda);
  border-radius: 6px;
  font: inherit;
  font-weight: 400;
  color: var(--cor-texto);
  background: var(--cor-superficie);
}

.adicionar-exame {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.icone-botao {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--cor-texto-suave);
}

.icone-botao:hover {
  background: var(--cor-primaria-suave);
  color: var(--cor-primaria);
}

.botao--leve {
  align-self: flex-start;
  height: 30px;
  font-size: 12px;
}

.legenda {
  margin: 0;
  font-size: 11px;
  color: var(--cor-texto-suave);
}

.acoes {
  position: sticky;
  bottom: 12px;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 20px;
}

.acoes__texto {
  display: flex;
  gap: 12px;
  color: var(--cor-primaria);
}

.acoes__aviso {
  color: var(--cor-alerta);
  font-weight: 600;
}

.acoes__texto strong {
  display: block;
  font-size: 13px;
  color: var(--cor-texto);
}

.acoes__texto small {
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.acoes__botoes {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}

.acoes .botao:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 1100px) {
  .revisao__colunas {
    grid-template-columns: 1fr;
  }

  .revisao__documento {
    position: static;
  }
}
</style>
