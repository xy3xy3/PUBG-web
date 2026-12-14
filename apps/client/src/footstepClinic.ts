import {clinicSamples} from './footstepScenes.js'
import {Sound} from './audio.js'
import {footstepAnswers,FootstepQuiz,type FootstepAnswer} from './footstepQuiz.js'
import {t} from './i18n.js'
import './footstepClinic.css'

const labels:Record<FootstepAnswer,string>={wall:'Same floor behind wall',above:'Floor above',stairs:'Stairway'}
export function openFootstepClinic(volume:number){
  if(document.querySelector('#footstepClinic'))return
  let quiz=new FootstepQuiz()
  let busy=false,failed=false
  const samples=clinicSamples()
  const audio=new Sound()
  const dialog=document.createElement('dialog')
  dialog.id='footstepClinic'
  dialog.setAttribute('aria-labelledby','footstepTitle')
  dialog.innerHTML=`<header><h2 id="footstepTitle">${t('Footstep listening test')}</h2><button type="button" data-clinic="close">${t('Close')}</button></header>
    <p>${t('Listen on headphones. Nine clips from the same training building, with no location hints until you finish.')}</p>
    <p aria-live="polite" data-clinic-status></p><div data-clinic-actions></div><div data-clinic-result></div>`
  const status=dialog.querySelector<HTMLElement>('[data-clinic-status]')!
  const actions=dialog.querySelector<HTMLElement>('[data-clinic-actions]')!
  const result=dialog.querySelector<HTMLElement>('[data-clinic-result]')!
  const draw=()=>{
    if(!quiz.next){
      status.textContent=t('Locations identified: {0} / {1}',quiz.score,quiz.order.length)
      result.innerHTML='<ol>'+quiz.results.map(r=>'<li>'+t('{0} · You chose {1}',t(labels[r.expected]),t(labels[r.answer]))+'</li>').join('')+'</ol>'
      actions.innerHTML=`<button type="button" data-clinic="restart">${t('Start a new round')}</button>`
      actions.querySelector('button')?.focus({preventScroll:true})
      return
    }
    status.textContent=failed?t('Audio unavailable. Check sound output and try again.'):
      busy?t('Playing footsteps…'):t('Clip {0} / {1}',quiz.results.length+1,quiz.order.length)
    actions.innerHTML=`<button type="button" data-clinic="play" ${busy?'disabled':''}>${t(quiz.played?'Replay footsteps':'Play footsteps')}</button>
      <div class="clinicChoices">${footstepAnswers.map(a=>`<button type="button" data-clinic="${a}" ${!quiz.played||busy?'disabled':''}>${t(labels[a])}</button>`).join('')}</div>`
    result.replaceChildren()
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  dialog.addEventListener('keyup',e=>e.stopPropagation())
  dialog.addEventListener('close',()=>{audio.stop();dialog.remove()},{once:true})
  dialog.addEventListener('click',async e=>{
    const action=(e.target as HTMLElement).closest<HTMLElement>('[data-clinic]')?.dataset.clinic
    if(action==='close'){dialog.close();return}
    if(action==='restart'){
      quiz=new FootstepQuiz()
      failed=false
      draw()
      actions.querySelector('button')?.focus({preventScroll:true})
      return
    }
    if(action==='play'&&quiz.next&&!busy){
      const sample=samples.scenes[quiz.next]
      busy=true
      failed=false
      draw()
      try{
        await audio.previewFootsteps(samples.s,sample.listener,sample.source,volume)
        if(dialog.open)quiz.played=true
      }catch{failed=true}
      busy=false
      if(dialog.open){
        draw()
        actions.querySelector<HTMLButtonElement>('.clinicChoices button:not([disabled])')?.focus({preventScroll:true})
      }
      return
    }
    if(!busy&&footstepAnswers.includes(action as FootstepAnswer)&&quiz.submit(action as FootstepAnswer)){
      draw()
      actions.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true})
    }
  })
  document.body.append(dialog)
  draw()
  dialog.showModal()
}
