(function(root){
 const f=(key,label,kind='long',options)=>({key,label,kind,options});
 const tasks=[
 [
  {title:'W 觀看影片與觀察重點',fields:[f('watched','我已完整觀看指定影片','check'),f('watchNotes','W 影片中我觀察到的重點（11～24字）','short')]},
  {title:'S 我的結論',fields:[f('conclusion','S 看完影片後，我得到的結論（11～24字）','short')]},
  {title:'Q 我的提問',fields:[f('question','Q 我的提問（不限字數；沒有問題可填「暫時沒有問題」）','open')]}
 ],[
  {title:'讀懂實物標示',fields:[f('labelSource','標示資料來源','select',[['actual','本組行動電源實物'],['teacher','教師提供的標示照片或資料卡']]),f('labelName','器材名稱或資料卡編號','text'),f('capacity','容量（mAh）','number'),f('voltage','該容量對應電壓（V）','number'),f('rated','額定容量與對應電壓；沒有標示請寫未標示','text'),f('output','USB 輸出電壓、電流與規格','text'),f('labelReason','為什麼不同電壓下的 mAh 不能直接比較？')]},
  {title:'先手算 Wh，再查證',fields:[f('labelWh','標示電能（Wh）','number'),f('conversionWork','完整換算式、代入數值、結果與單位','math'),f('conversionReason','說明各數值的意義、換算理由與核對方式')]},
  {title:'留下自己的續航預測',fields:[f('assumedW','預測使用的負載功率（W）','number'),f('eta','假設效率（%）','number'),f('predictedHours','先行預測時間（小時）','number'),f('predictionWork','完整推估算式','math'),f('predictionReason','為什麼這樣假設效率與功率？尚未量測時有哪些限制？')]}
 ],[
  {title:'分工、接線與安全確認',fields:[f('operator','操作／讀值人員','text'),f('timer','計時人員','text'),f('recorder','紀錄／數據管理人員','text'),f('safetyObserver','安全觀察人員，可兼任','text'),f('setting','固定風扇檔位、線材與起始充電狀態','text'),f('capacity','本次實物容量（mAh）','number'),f('voltage','本次容量對應電壓（V）','number'),f('safe','已確認護網、串接、歸零；異常時停機通知教師','check')]},
  {title:'表 A 十分鐘原始量測與證據',fields:[f('obs5','第5分鐘安全觀察：溫度與聲音'),f('obs10','第10分鐘安全觀察：溫度、聲音與照片說明'),f('powerObservation','現場寫作：功率有無變化？自己的觀察、可能原因及推估思路'),f('cableA','線材A條件與量得 V／A／W','text'),f('cableB','線材B條件與量得 V／A／W','text'),f('cableReason','不同線材的比較結果與限制；若讀值無明顯差異也要如實說明')]},
  {title:'學習單 B 完整手算與續航推估',fields:[f('labelWh','實物標示電能（Wh）','number'),f('averageW','第1～10分鐘平均功率（W）','number'),f('energyWh','10分鐘耗能增量（Wh）','number'),f('crossWh','平均W×10÷60的交叉核對耗能（Wh）','number'),f('fractionPercent','10分鐘耗能占標示電能（%）','number'),f('eta','本組假設效率（%）','number'),f('hours','推估運轉時間（小時）','number'),f('calculationWork','逐項寫出標示Wh、平均W、耗能、占比與時間的完整算式','math'),f('etaReason','假設效率的理由；為什麼短時耗能占比不是完整放電效率？'),f('limitations','10分鐘代表全程的條件，以及可能不準的情況')]}
 ],[
  {title:'人為主張與 AI 查證紀錄',fields:[f('analysisMode','這份分析使用哪種資料？','select',[['practice','公版A模擬資料練習，待本組實測後完成驗證'],['own','本組十分鐘實測與手算']]),f('humanClaim','交給 AI 前，自己的主張、算式與依據'),f('aiClaim','AI 的說法或計算；未使用時說明查證對象'),f('ownEvidence','逐項對照自己的手算或原始數據'),f('agreement','對照結果','select',[['agree','一致'],['part','部分一致'],['disagree','不一致']]),f('decision','我的處理','select',[['adopt','採用'],['revise','修正'],['reject','暫不採用']]),f('decisionReason','採用、修正或暫不採用的理由；不能只抄 AI 結論')]},
  {title:'報告與 AI 使用揭露',fields:[f('report','完整報告摘要：數據、推估結果、假設、限制與個人反思'),f('tool','工具名稱或未使用 AI','text'),f('aiDate','使用／查證日期','text'),f('aiPart','AI 協助的部分；未使用時說明自己的方法'),f('selfPart','由自己完成的手算、推理與結論；公版練習須說明尚未實測')]},
  {title:'完整放電比較與反思',fields:[f('teacherDuration','完整放電比較資料的運轉時間（小時）','number'),f('teacherWh','完整放電比較資料的輸出電能（Wh）','number'),f('teacherConditions','比較資料的來源、器材、檔位及條件（公版請註明模擬）','text'),f('differenceHours','本組或公版推估－完整放電比較時間（小時，可正可負）','signed'),f('errorPercent','相對誤差絕對值（%）','number'),f('comparisonWork','完整誤差與比較計算式','math'),f('differenceReason','差異原因與條件限制，不能直接宣稱產品標示失真'),f('reflection','原先想法如何改變？下一次要改進什麼？')]}
 ],[
  {title:'提交可驗證的 e度 互動截圖',fields:[f('privacy','截圖保留完整對話脈絡，已移除無關個資','check')]}
 ],[
  {title:'安全處置與操作理由',fields:[f('safety','異味或葉片卡住時如何處理？','select',[['stop','停止供電並通知教師'],['touch','繼續通電並用手排除'],['ignore','繼續操作']]),f('safetyReason','寫出停機、檢查與重新操作的完整安全程序與理由')]},
  {title:'能量路徑與合理推估',fields:[f('energy','太陽能供風扇運轉的順序','select',[['light-electric-motion','光能、電能、動能'],['electric-light-motion','電能、光能、動能']]),f('energyReason','說明發電、儲能與用電的角色，以及中間損耗')]},
  {title:'剩餘時間預測系統構想與發表準備',fields:[f('systemInputs','系統需要輸入哪些數據？如何取得？'),f('systemFormula','剩餘時間的公式或運算步驟與單位','math'),f('systemLimits','電量下降、發熱或轉速變動時，系統如何提醒不確定性？'),f('oralAnswer','不看 AI，如何向同學解釋不同電壓的mAh、假設效率與推估限制？')]}
 ]];
 function upgrade(lab={}){if(lab.version==='worksheet-v2')return lab;const next={...lab,version:'worksheet-v2',stations:{},previousVersion:{version:lab.version||'rotation-v1',stations:lab.stations||{}}};for(const [i,entry] of Object.entries(lab.stations||{})){const e={...entry};delete e.submission;e.summary0=e.answer||'';e.aiUse=e.aiUse||{};if(Array.isArray(e.ai))e.aiUse[0]=e.ai;if(i==='2'){e.previousThreeMinuteRows=e.rows||[];e.rows=[]}next.stations[i]=e}return next}
 function currentActivities(lab={}){let next=upgrade(lab);const entry=next.stations?.[0];if(entry&&entry.activity!=='wsq-v1')next={...next,stations:{...next.stations,0:{activity:'wsq-v1',aiUse:{}}},activityArchive:{...next.activityArchive,0:[...(next.activityArchive?.[0]||[]),entry]}};return next}
 function entryReview(entry={},images=[]){const issues=[];if(entry.completed!==true)issues.push('請先完成教師指定的專屬e度設計師互動。');if(entry.correctShown!==true)issues.push('請確認截圖包含最後答對或完成通過的畫面。');if(entry.privacy!==true)issues.push('請確認圖片清楚可讀，並移除無關個資。');const ids=entry.imageIds;if(!Array.isArray(ids)||ids.length<1||ids.length>5||new Set(ids).size!==ids.length||!ids.every(id=>images.some(img=>img.id===id)))issues.push('請選取本人最後答對畫面的截圖，最多5張。');return {passed:issues.length===0,issues,strengths:[],bonus:0}}
 function entryPassed(lab={},images=[]){const e=lab.entryGate;if(!e?.submission||e.submission.version!=='entry-designer-v1')return false;return e.submission.fingerprint===root.Rotation.fingerprint(e)&&entryReview(e,images).passed}
 root.Worksheet={tasks,upgrade:currentActivities,total:tasks.reduce((sum,t)=>sum+t.length,0),entryReview,entryPassed,designerUrl:'https://adl.edu.tw/modules_new.php?op=modload&name=schoolReport&file=mission_report_new&mission=QVRPRE8zTjJjPT1B'};
})(typeof window==='undefined'?globalThis:window);
