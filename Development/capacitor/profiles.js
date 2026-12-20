// Included only in the local preview image.
if (location.origin === 'http://127.0.0.1:8787' && !code) {
  const form=document.querySelector('#auth')
  function showProfiles(){
    document.querySelector('#title').textContent='Волна · тестовый чат'
    document.querySelector('#subtitle').textContent='Выберите профиль. Второй откройте в приватном окне.'
  }
  new MutationObserver(showProfiles).observe(form,{attributes:true,attributeFilter:['hidden']})
  showProfiles()
  for(const field of [...form.children]) field.style.display='none'
  document.querySelector('#ticketBtn').style.display='none'
  for (const name of ['Маяк','Коралл']) {
    const button=document.createElement('button')
    button.type='button'
    button.className='primary'
    button.textContent=name
    button.onclick=async()=>{
      const buttons=form.querySelectorAll('button')
      buttons.forEach(b=>b.disabled=true)
      try {
        await api('/login',{name,password:'volna-local-demo-'+name})
        location.replace('/rooms.html')
      } catch(e) {
        error(e)
        buttons.forEach(b=>b.disabled=false)
      }
    }
    form.append(button)
  }
}
