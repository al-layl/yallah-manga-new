import sys,os,shutil; from anki.collection import Collection, ImportAnkiPackageRequest, ImportAnkiPackageOptions
shutil.rmtree('/tmp/col',ignore_errors=True); os.makedirs('/tmp/col'); c=Collection('/tmp/col/c.anki2')
for i in range(2):
    r=c.import_anki_package(ImportAnkiPackageRequest(package_path=sys.argv[1],options=ImportAnkiPackageOptions(merge_notetypes=True))); print('import',i,'new',len(r.log.new),'dup',len(r.log.duplicate),'upd',len(r.log.updated),'conf',len(r.log.conflicting)+len(r.log.missing_notetype))
print([d.name for d in c.decks.all_names_and_ids()],os.listdir('/tmp/col/c.media'))
for i in c.find_cards(''): k=c.get_card(i); print(k.type,k.queue,k.note()['Word'],'| Q:',k.question()[-230:].replace('\n','')); print('  A:',k.answer()[-330:].replace('\n',''))
print(c.fix_integrity())
