// On-page notices work without desktop notification permission.
function notifyUser(message, kind = 'success') {
  const stack = document.getElementById('notices');
  const item = document.createElement('div');
  item.className = 'notice ' + kind;
  const icon = document.createElement('strong');
  icon.setAttribute('aria-hidden','true');
  icon.textContent = ({ice:'❄',error:'!',award:'✦',remove:'−'})[kind] || '✓';
  const copy = document.createElement('span');
  copy.textContent = message;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label','Dismiss notification');
  let timer;
  function dismiss(){clearTimeout(timer); item.remove()}
  function start(){clearTimeout(timer); timer=setTimeout(dismiss,kind==='success'?3800:6500)}
  close.onclick = dismiss;
  item.onmouseenter = item.onfocusin = () => clearTimeout(timer);
  item.onmouseleave = item.onfocusout = start;
  item.append(icon,copy,close);
  stack.append(item);
  if(stack.children.length>4)stack.children[0].remove();
  start();
}
