const interval='(−∞, −1) ∪ (−1, 2]';
export const bridgeTasks = [
  {from:1,to:[-3,7.1],copy:'x + 1',result:'x + 1 ≠ 0',prompt:'按住 (x + 1)，往下拖到第二行左侧',ask:'分母必须满足什么条件？',answers:['≠ 0','= 0'],error:'分母不能为 0，否则分式没有意义。'},
  {from:3,to:[3,7.1],copy:'2 − x',result:'2 − x ≥ 0',prompt:'把 (2 − x) 拖到第二行右侧',ask:'根号里面能等于 0 吗？',answers:['≥ 0','> 0'],error:'√0 = 0，根号里面可以等于 0，别漏掉等号。'},
  {from:4,to:[-3,5.35],copy:'x + 1 ≠ 0',result:'x ≠ −1',prompt:'把 x + 1 ≠ 0 拖到第三行左侧',ask:'两边同时减 1，禁区在哪里？',answers:['+1 移项变 −1，x ≠ −1','x ≠ 1'],error:'两边同时减 1，右边是 0 − 1 = −1。'},
  {from:5,to:[3,5.35],copy:'2 − x ≥ 0',result:'x ≤ 2',prompt:'把 2 − x ≥ 0 拖到第三行右侧',ask:'两边同时加 x，飞行极限是多少？',answers:['2 ≥ x，即 x ≤ 2','x ≥ 2'],error:'2 ≥ x 表示 x 不超过 2。交换左右两边，符号也要转向。'},
  {from:6,to:[0,3.6],copy:'x ≠ −1',prompt:'把 x ≠ −1 拖到第四行中央，留下禁区'},
  {from:7,to:[0,3.6],copy:'x ≤ 2',result:interval,prompt:'再把 x ≤ 2 拖到同一处，合并两个条件',ask:'哪条航线排除 −1，同时包含 2？',answers:[interval,'(−∞, −1) ∪ (−1, 2)','(−∞, 2]'],error:'2 是实心落脚石，必须用 ] 收进来。圆括号 ) 会漏掉 2。'}
];
