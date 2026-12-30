// JR UI v1. Ext owns component lifetimes, keyboard handling and events.
(function () {
    'use strict';
    if (window.JRUIv1) return;
    function group(cls, items) {
        return new Ext.Container({autoEl: 'div', layout: 'auto', cls: cls, items: items});
    }
    function button(text, handler, primary) {
        return new Ext.Button({text: text, handler: handler,
            cls: 'jr-button' + (primary ? ' jr-primary primary-button' : '')});
    }
    function hint(node, message) {
        node.classList.add('jr-hint');
        node.tabIndex = 0;
        node.setAttribute('role','button');
        node.setAttribute('aria-label',message);
        node.removeAttribute('title');
        node.onclick = function (e) { e.preventDefault(); e.stopPropagation(); node.focus(); };
        if (window.JRManagerHint) window.JRManagerHint(node, function () { return node.getAttribute('aria-label'); });
        else node.title = message;
    }
    function dialog(config) {
        config.cls = 'jr-ui jr-dialog ' + (config.cls || '');
        config.buttonAlign = config.buttonAlign || 'right';
        // Keep Ext's footer order consistent with the editor. Preserve component instances.
        if (config.buttons) {
            config.buttons.forEach(function (item) {
                if (/^(Закрыть|Отмена)$/.test(item.text)) item.cls = (item.cls || '') + ' jr-cancel';
            });
            var primary = config.buttons.findIndex(function (item) {
                return /\bprimary-button\b/.test(item.cls || '');
            });
            if (primary >= 0) config.buttons.push(config.buttons.splice(primary, 1)[0]);
        }
        // MODX 3.2.4 delays these classes by 250 ms, even if the window was destroyed.
        if (window.MODx && !config.onShow) {
            config.onShow = function () {
                this.el.addClass('anim-ready');
                this.el.addClass('zoom-in');
                var mask = this.mask && (this.mask.el || this.mask);
                if (mask) mask.addClass('fade-in');
            };
        }
        var win = new Ext.Window(config);
        win.on('afterrender', function () {
            win.el.dom.querySelectorAll('[data-jr-hint]').forEach(function (el) {
                hint(el, el.getAttribute('data-jr-hint'));
            });
        });
        return win;
    }
    // Row buttons and the context menu share the same actions and visibility.
    function rowActions(actions, iconUrl) {
        var encode = Ext.util.Format.htmlEncode;
        function visible(record) {
            return actions.filter(function (action) { return !action.when || action.when(record.data); });
        }
        function primary(list) {
            return list.length >= 6 ? list.filter(function (a) { return !a.secondary; }).slice(0, 4) : list;
        }
        return {
            render: function (record) {
                var list = visible(record);
                var inline = primary(list);
                return inline.map(function (action) {
                    var title = encode(action.title);
                    return '<button type="button" class="jr-icon' + (action.danger ? ' jr-danger' : '') +
                        '" data-act="' + encode(action.key) + '" title="' + title + '" aria-label="' + title +
                        '"><img alt="" src="' + encode(iconUrl(action.icon)) + '"></button>';
                }).join('') + (inline.length === list.length ? '' :
                    '<button type="button" class="jr-icon jr-more" data-act="more" aria-label="Ещё действия" aria-haspopup="menu">•••</button>');
            },
            bind: function (grid, dispatch) {
                var menu;
                grid.on('cellclick', function (g, row, col, e) {
                    var button = e.getTarget('button[data-act]');
                    if (!button) return;
                    e.stopEvent();
                    var key = button.getAttribute('data-act'), record = g.getStore().getAt(row);
                    if (key !== 'more') return dispatch(key, record);
                    var bounds = button.getBoundingClientRect(), list = visible(record), inline = primary(list);
                    openMenu(record, [bounds.left + window.scrollX, bounds.bottom + window.scrollY],
                        list.filter(function (a) { return inline.indexOf(a) === -1; }));
                });
                grid.on('rowcontextmenu', function (g, row, e) {
                    e.stopEvent();
                    g.getSelectionModel().selectRow(row);
                    var record = g.getStore().getAt(row);
                    openMenu(record, e.getXY(), visible(record));
                });
                function openMenu(record, xy, commands) {
                    var items = [];
                    commands.forEach(function (action) {
                        if (action.danger && items.length) items.push('-');
                        items.push({cls: action.danger ? 'jr-menu-danger' : '', text: encode(action.title), handler: function () { dispatch(action.key, record); }});
                    });
                    if (menu) menu.destroy();
                    menu = new Ext.menu.Menu({items: items});
                    menu.showAt(xy);
                }
                grid.on('destroy', function () { if (menu) menu.destroy(); });
            }
        };
    }
    window.JRUIv1 = Object.freeze({
        hint: hint, button: button, dialog: dialog, rowActions: rowActions,
        list: function (config) {
            var heading = new Ext.BoxComponent({autoEl: {tag:'h3', cls:'jr-heading',
                html:Ext.util.Format.htmlEncode(config.title)}});
            var count = new Ext.BoxComponent({autoEl:{tag:'span', cls:'jr-count', 'aria-live':'polite'}});
            var header = group('jr-line', [heading, count].concat(config.links || []));
            var toolbar = group('jr-line', [group('jr-actions', config.actions), group('jr-filters', config.filters)]);
            var grid = group('jr-grid-scroll', [config.grid]);
            var panel = new Ext.Panel({id:config.id, cls:'jr-ui jr-list ' + (config.cls || ''), border:false, autoHeight:true,
                items:[header].concat(config.summary || [], [toolbar, grid]),
                listeners:{afterrender:config.load}});
            panel.setCount = function (n) {
                if (count.rendered) count.getEl().dom.textContent = String(n);
            };
            return panel;
        }
    });
}());
